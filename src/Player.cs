using System.Diagnostics;
using System.Runtime.InteropServices;
using Windows.Graphics.Imaging;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace Glyphloom;

/// <summary>
/// Follows the Spotify app on this PC while the user has it switched on: song name, artist and cover from Windows' own
/// media controls, and 16 loudness levels from the app's sound. The sound itself is never stored or sent on.
/// </summary>
sealed class Player(Action<object> send) : IDisposable
{
    // GLYPHLOOM_PLAYER follows another program instead (testing).
    static readonly string App = Environment.GetEnvironmentVariable("GLYPHLOOM_PLAYER") ?? "spotify";
    readonly CancellationTokenSource stop = new();

    public void Start()
    {
        _ = Task.Run(Watch);
        new Thread(Listen) { IsBackground = true, Name = "Levels" }.Start();
    }
    public void Dispose() => stop.Cancel();

    // ---- What is playing ----
    async Task Watch()
    {
        GlobalSystemMediaTransportControlsSessionManager? all = null;
        string last = "", artOf = "";
        string? art = null;
        var tries = 0;
        while (!stop.IsCancellationRequested)
        {
            try
            {
                all ??= await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
                var s = all.GetSessions().FirstOrDefault(x => x.SourceAppUserModelId.Contains(App, StringComparison.OrdinalIgnoreCase));
                string title = "", artist = "", album = "";
                var playing = false;
                if (s is not null)
                {
                    playing = s.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                    var m = await s.TryGetMediaPropertiesAsync();
                    (title, artist, album) = (m.Title ?? "", m.Artist ?? "", m.AlbumTitle ?? "");
                    var song = title + "\n" + artist + "\n" + album;
                    if (song != artOf) { artOf = song; art = null; tries = 0; }
                    // The cover often arrives a moment after the name.
                    if (art is null && tries++ < 8 && m.Thumbnail is { } t) art = await Cover(t);
                }
                else (artOf, art) = ("", null);
                var now = $"{title}\n{artist}\n{album}\n{playing}\n{art?.Length}\n{s is not null}\n{Root() is not null}";
                if (now != last)
                {
                    last = now;
                    Tell(new { ev = "track", open = s is not null || Root() is not null, title, artist, album, playing, art });
                }
            }
            catch (Exception) when (!stop.IsCancellationRequested) { all = null; }
            try { await Task.Delay(700, stop.Token); } catch (OperationCanceledException) { return; }
        }
    }

    static async Task<string?> Cover(IRandomAccessStreamReference r)
    {
        using var s = await r.OpenReadAsync();
        if (s.Size is 0 or > 10_000_000) return null;
        return "data:image/png;base64," + Convert.ToBase64String(await Picture(s, 400));
    }

    /// <summary>Any picture Windows can read, as PNG no larger than the given side.</summary>
    public static async Task<byte[]> Picture(IRandomAccessStream s, uint side)
    {
        var d = await BitmapDecoder.CreateAsync(s);
        var k = Math.Min(1.0, side / (double)Math.Max(d.PixelWidth, d.PixelHeight));
        var t = new BitmapTransform
        {
            ScaledWidth = Math.Max(1, (uint)(d.PixelWidth * k)), ScaledHeight = Math.Max(1, (uint)(d.PixelHeight * k)),
            InterpolationMode = BitmapInterpolationMode.Fant
        };
        using var b = await d.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Straight, t, ExifOrientationMode.RespectExifOrientation, ColorManagementMode.ColorManageToSRgb);
        using var o = new InMemoryRandomAccessStream();
        var e = await BitmapEncoder.CreateAsync(BitmapEncoder.PngEncoderId, o);
        e.SetSoftwareBitmap(b);
        await e.FlushAsync();
        o.Seek(0);
        using var m = new MemoryStream();
        await o.AsStreamForRead().CopyToAsync(m);
        return m.ToArray();
    }

    void Tell(object o) { if (!stop.IsCancellationRequested) send(o); }

    /// <summary>The first process of the app; its children make the sound.</summary>
    static int? Root()
    {
        int? id = null;
        var first = DateTime.MaxValue;
        foreach (var p in Process.GetProcessesByName(App))
            using (p)
                try { if (p.StartTime < first) (first, id) = (p.StartTime, p.Id); }
                catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) { }
        return id;
    }

    // ---- How loud it is: 16 bands, 30 times a second ----
    const int Rate = 44100, N = 2048;
    void Listen()
    {
        while (!stop.IsCancellationRequested)
        {
            var pid = Root();
            if (pid is null) { stop.Token.WaitHandle.WaitOne(1000); continue; }
            try { Capture(pid.Value); }
            catch (Exception e) when (e is COMException or InvalidCastException or EntryPointNotFoundException or TimeoutException)
            {
                Tell(new { ev = "deaf", why = "0x" + e.HResult.ToString("X8") });
                stop.Token.WaitHandle.WaitOne(5000);
            }
        }
    }

    void Capture(int pid)
    {
        var client = Loopback.Open(pid);
        using var ready = new AutoResetEvent(false);
        try
        {
            var f = new WaveFormat { Tag = 1, Channels = 2, Rate = Rate, Bytes = Rate * 4, Align = 4, Bits = 16 };
            Marshal.ThrowExceptionForHR(client.Initialize(0, 0x20000 | 0x40000 | 0x80000000, 200000, 0, ref f, IntPtr.Zero));
            Marshal.ThrowExceptionForHR(client.SetEventHandle(ready.SafeWaitHandle.DangerousGetHandle()));
            var iid = typeof(IAudioCaptureClient).GUID;
            Marshal.ThrowExceptionForHR(client.GetService(ref iid, out var o));
            var cap = (IAudioCaptureClient)o;
            Marshal.ThrowExceptionForHR(client.Start());
            var ring = new float[N];
            var at = 0;
            var v = new double[16];
            var top = new double[16];
            var clock = Stopwatch.StartNew();
            long sent = 0, heard = 0, looked = 0;
            var quiet = false;
            while (!stop.IsCancellationRequested)
            {
                ready.WaitOne(15);
                while (cap.GetNextPacketSize(out var n) == 0 && n > 0)
                {
                    Marshal.ThrowExceptionForHR(cap.GetBuffer(out var data, out n, out var flags, out _, out _));
                    unsafe
                    {
                        var p = (short*)data;
                        for (var i = 0; i < n; i++) { ring[at] = (flags & 2) != 0 ? 0 : (p[i * 2] + p[i * 2 + 1]) / 65536f; at = (at + 1) % N; }
                    }
                    cap.ReleaseBuffer(n);
                    heard = clock.ElapsedMilliseconds;
                }
                var now = clock.ElapsedMilliseconds;
                if (now - sent < 33) continue;
                sent = Math.Max(sent + 33, now - 33);
                if (now - heard > 120) Array.Clear(ring);
                var l = Levels(ring, at, v, top);
                var none = l.All(x => x == 0);
                if (!(none && quiet)) Tell(new { ev = "levels", v = l });
                quiet = none;
                if (now - looked > 2000) { looked = now; if (Root() != pid) return; }
            }
        }
        finally { client.Stop(); Marshal.ReleaseComObject(client); }
    }

    static readonly int[] Edge = Edges();
    static int[] Edges()
    {
        var e = Enumerable.Range(0, 17).Select(i => (int)Math.Round(40 * Math.Pow(225, i / 16.0) / (Rate / (double)N))).ToArray();
        for (var i = 1; i < 17; i++) e[i] = Math.Max(e[i], e[i - 1] + 1);
        return e;
    }
    /// <summary>Same measure as for music files; "loud" adapts to the last half minute instead of the whole song.</summary>
    static int[] Levels(float[] ring, int at, double[] v, double[] top)
    {
        double[] re = new double[N], im = new double[N];
        for (var i = 0; i < N; i++) re[i] = ring[(at + i) % N] * (.5 - .5 * Math.Cos(2 * Math.PI * i / N));
        Fft(re, im);
        for (var b = 0; b < 16; b++)
        {
            double m = 0;
            for (var k = Edge[b]; k < Edge[b + 1]; k++) m = Math.Max(m, re[k] * re[k] + im[k] * im[k]);
            v[b] = Math.Max(Math.Sqrt(m), v[b] * .86);
            top[b] = Math.Max(v[b], top[b] * .9985);
        }
        var loud = Math.Max(top.Max(), .5);
        return v.Select((x, b) => (int)Math.Round(80 * Math.Min(1, Math.Pow(x / Math.Max(Math.Max(top[b], loud * .02), .3), .8)))).Select(x => x < 2 ? 0 : x).ToArray();
    }
    static void Fft(double[] re, double[] im)
    {
        var n = re.Length;
        for (int i = 1, j = 0; i < n; i++)
        {
            var b = n >> 1;
            for (; (j & b) != 0; b >>= 1) j ^= b;
            j ^= b;
            if (i < j) { (re[i], re[j]) = (re[j], re[i]); (im[i], im[j]) = (im[j], im[i]); }
        }
        for (var l = 2; l <= n; l <<= 1)
        {
            double a = -2 * Math.PI / l, wr = Math.Cos(a), wi = Math.Sin(a);
            var h = l >> 1;
            for (var i = 0; i < n; i += l)
            {
                double cr = 1, ci = 0;
                for (var k = i; k < i + h; k++)
                {
                    double tr = re[k + h] * cr - im[k + h] * ci, ti = re[k + h] * ci + im[k + h] * cr;
                    re[k + h] = re[k] - tr; im[k + h] = im[k] - ti; re[k] += tr; im[k] += ti;
                    (cr, ci) = (cr * wr - ci * wi, cr * wi + ci * wr);
                }
            }
        }
    }
}

// ---- Windows' "sound of one program" capture (Windows 10 2004 and later) ----
static class Loopback
{
    [StructLayout(LayoutKind.Sequential)] struct Params { public int Type, Pid, Mode; }
    [StructLayout(LayoutKind.Sequential)] struct Blob { public ushort Vt, A, B, C; public int Size; public IntPtr Data; }
    [DllImport("Mmdevapi.dll", ExactSpelling = true, CharSet = CharSet.Unicode)]
    static extern int ActivateAudioInterfaceAsync(string path, ref Guid iid, IntPtr args, IActivateHandler done, out IActivateOperation op);

    sealed class Done : IActivateHandler, IAgileObject
    {
        public readonly ManualResetEventSlim Ready = new();
        public void ActivateCompleted(IActivateOperation op) => Ready.Set();
    }
    public static IAudioClient Open(int pid)
    {
        var p = new Params { Type = 1, Pid = pid, Mode = 0 }; // this process and its children
        IntPtr pp = Marshal.AllocHGlobal(Marshal.SizeOf(p)), pb = Marshal.AllocHGlobal(Marshal.SizeOf<Blob>());
        try
        {
            Marshal.StructureToPtr(p, pp, false);
            Marshal.StructureToPtr(new Blob { Vt = 65, Size = Marshal.SizeOf(p), Data = pp }, pb, false);
            var iid = typeof(IAudioClient).GUID;
            var h = new Done();
            Marshal.ThrowExceptionForHR(ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref iid, pb, h, out var op));
            if (!h.Ready.Wait(5000)) throw new TimeoutException();
            op.GetActivateResult(out var hr, out var o);
            Marshal.ThrowExceptionForHR(hr);
            return (IAudioClient)o;
        }
        finally { Marshal.FreeHGlobal(pb); Marshal.FreeHGlobal(pp); }
    }
}
[StructLayout(LayoutKind.Sequential, Pack = 2)]
struct WaveFormat { public ushort Tag, Channels; public int Rate, Bytes; public ushort Align, Bits, Extra; }
[ComImport, Guid("94ea2b94-e9cc-49e0-c0ff-ee64ca8f5b90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAgileObject { }
[ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IActivateHandler { void ActivateCompleted(IActivateOperation op); }
[ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IActivateOperation { void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient
{
    [PreserveSig] int Initialize(int share, uint flags, long buffer, long period, ref WaveFormat f, IntPtr session);
    [PreserveSig] int GetBufferSize(out int n);
    [PreserveSig] int GetStreamLatency(out long n);
    [PreserveSig] int GetCurrentPadding(out int n);
    [PreserveSig] int IsFormatSupported(int share, ref WaveFormat f, out IntPtr near);
    [PreserveSig] int GetMixFormat(out IntPtr f);
    [PreserveSig] int GetDevicePeriod(out long a, out long b);
    [PreserveSig] int Start();
    [PreserveSig] int Stop();
    [PreserveSig] int Reset();
    [PreserveSig] int SetEventHandle(IntPtr h);
    [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioCaptureClient
{
    [PreserveSig] int GetBuffer(out IntPtr data, out int frames, out int flags, out long pos, out long time);
    [PreserveSig] int ReleaseBuffer(int frames);
    [PreserveSig] int GetNextPacketSize(out int frames);
}
