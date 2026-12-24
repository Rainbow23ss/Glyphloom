using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.VisualBasic.FileIO;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Glyphloom;

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Studio(args.FirstOrDefault(File.Exists)));
    }
}

/// <summary>The window. The interface lives in embedded files; this class gives it files, dialogs and window control.</summary>
sealed class Studio : Form
{
    const string Origin = "https://glyphloom.example/";
    const long MaxProject = 40_000_000;
    // GLYPHLOOM_DATA moves every stored file elsewhere (portable use, testing).
    static readonly string? Custom = Environment.GetEnvironmentVariable("GLYPHLOOM_DATA");
    static readonly string Data = Custom ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Glyphloom");
    static readonly string Library = Custom is null
        ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Glyphloom") : Path.Combine(Custom, "Library");
    static string Draft => Path.Combine(Data, "draft.json");
    static string DraftSound => Path.Combine(Data, "draft-sound.txt");
    static string WindowFile => Path.Combine(Data, "window.json");

    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    readonly HashSet<string> written = new(StringComparer.OrdinalIgnoreCase);
    string? startFile;
    Player? player;
    FormWindowState before;
    Rectangle beforeBounds;

    public Studio(string? file)
    {
        startFile = file;
        Text = "Glyphloom";
        BackColor = Color.FromArgb(0x16, 0x10, 0x1e);
        MinimumSize = new Size(1080, 680);
        var area = Screen.PrimaryScreen!.WorkingArea;
        Size = new Size(Math.Max(1080, area.Width * 9 / 10), Math.Max(680, area.Height * 9 / 10));
        StartPosition = FormStartPosition.CenterScreen;
        using (var s = Resource("icon.ico")) Icon = new Icon(s!);
        RestoreWindow();
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        Load += async (_, _) => await Start();
        FormClosing += (_, _) => { player?.Dispose(); RememberWindow(); };
    }

    static Stream? Resource(string name) => typeof(Studio).Assembly.GetManifestResourceStream(name);

    async Task Start()
    {
        TitleBar("#16101e", true);
        try
        {
            Directory.CreateDirectory(Data);
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Data, "WebView"));
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show("Glyphloom needs the Microsoft Edge WebView2 Runtime, which is missing on this PC.\n\nOpen Microsoft's download page?", "Glyphloom", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                OpenLink("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close();
            return;
        }
        catch (Exception e)
        {
            MessageBox.Show("Glyphloom could not start.\n\n" + e.Message, "Glyphloom", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }
        var core = web.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.AddWebResourceRequestedFilter(Origin + "*", CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += Serve;
        core.WebMessageReceived += Message;
        core.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith(Origin)) e.Cancel = true; };
        core.NewWindowRequested += (_, e) => e.Handled = true;
        core.PermissionRequested += (_, e) => e.State = e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ? CoreWebView2PermissionState.Deny : e.State;
        core.Navigate(Origin + "index.html");
    }

    void Serve(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var path = new Uri(e.Request.Uri).AbsolutePath.TrimStart('/');
        var env = web.CoreWebView2.Environment;
        var s = Resource("web/" + path);
        if (s is null) { e.Response = env.CreateWebResourceResponse(null, 404, "Not Found", ""); return; }
        var type = Path.GetExtension(path) switch
        {
            ".html" => "text/html; charset=utf-8", ".css" => "text/css; charset=utf-8", ".js" => "text/javascript; charset=utf-8",
            ".woff2" => "font/woff2", _ => "application/octet-stream"
        };
        e.Response = env.CreateWebResourceResponse(s, 200, "OK", "Content-Type: " + type +
            "\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data: blob:; media-src blob:");
    }

    // ---- Requests from the interface: { id, cmd, a } → { id, ok, v } ----
    void Message(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!e.Source.StartsWith(Origin)) return;
        using var doc = JsonDocument.Parse(e.WebMessageAsJson);
        var m = doc.RootElement.Clone();
        // Dialogs must not open inside the browser's own callback.
        BeginInvoke(() =>
        {
            object answer;
            var id = m.GetProperty("id").GetInt32();
            var cmd = m.GetProperty("cmd").GetString()!;
            if (cmd == "decode") { _ = Decode(id, m.GetProperty("a").GetProperty("b64").GetString()!); return; }
            try { answer = new { id, ok = true, v = Run(cmd, m.GetProperty("a")) }; }
            catch (Exception x) { answer = new { id, ok = false, v = (object?)x.Message }; }
            web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(answer));
        });
    }

    // Pictures the browser cannot read (HEIC, TIFF…) go through Windows' own readers.
    async Task Decode(int id, string b64)
    {
        object answer;
        try
        {
            using var s = new MemoryStream(Convert.FromBase64String(b64));
            var png = await Task.Run(() => Player.Picture(s.AsRandomAccessStream(), 1600));
            answer = new { id, ok = true, v = Convert.ToBase64String(png) };
        }
        catch (Exception x) { answer = new { id, ok = false, v = x.Message }; }
        web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(answer));
    }
    /// <summary>News from the player, sent from its own threads.</summary>
    void News(object o)
    {
        if (!IsHandleCreated || IsDisposed) return;
        var json = JsonSerializer.Serialize(o);
        try { BeginInvoke(() => web.CoreWebView2?.PostWebMessageAsJson(json)); } catch (InvalidOperationException) { }
    }

    object? Run(string cmd, JsonElement a)
    {
        string S(string k) => a.TryGetProperty(k, out var v) ? v.GetString() ?? "" : "";
        switch (cmd)
        {
            case "boot":
                var f = startFile; startFile = null;
                return new { file = f is null ? null : ReadAny(f), draft = File.Exists(Draft) ? File.ReadAllText(Draft) : null, sound = File.Exists(DraftSound) ? File.ReadAllText(DraftSound) : null };
            case "sound": WriteSafely(DraftSound, Encoding.UTF8.GetBytes(S("text"))); return true;
            case "get": return ReadProject(Find(S("id")).First());
            case "draft": WriteSafely(Draft, Encoding.UTF8.GetBytes(S("text"))); return true;
            case "export": return Export(S("name"), S("ext"), S("label"), S("b64") is { Length: > 0 } b ? Convert.FromBase64String(b) : Encoding.UTF8.GetBytes(S("text")));
            case "open":
                using (var d = new OpenFileDialog { Filter = S("label") + "|*.glyph;*.json;" + string.Join(';', Pictures.Select(x => "*" + x)), InitialDirectory = Directory.Exists(Library) ? Library : "" })
                    return d.ShowDialog(this) == DialogResult.OK ? ReadAny(d.FileName) : null;
            case "player":
                player?.Dispose(); player = null;
                if (a.GetProperty("on").GetBoolean()) { player = new Player(News); player.Start(); }
                return true;
            case "clip": return ClipboardPicture();
            case "clipmark": return (long)GetClipboardSequenceNumber();
            case "list": return ListLibrary();
            case "put": return Put(S("id"), S("name"), S("text"));
            case "remove":
                foreach (var p in Find(S("id"))) FileSystem.DeleteFile(p, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin);
                return true;
            case "reveal":
                if (written.Contains(S("path"))) Process.Start("explorer.exe", $"/select,\"{S("path")}\"");
                return true;
            case "folder":
                Directory.CreateDirectory(Library);
                Process.Start("explorer.exe", $"\"{Library}\"");
                return true;
            case "title": Text = S("text") is { Length: > 0 } t ? t + " - Glyphloom" : "Glyphloom"; return true;
            case "theme": TitleBar(S("bg"), a.GetProperty("dark").GetBoolean()); return true;
            case "full": Full(a.GetProperty("on").GetBoolean()); return true;
            case "quit": BeginInvoke(Close); return true;
            default: throw new InvalidOperationException("Unknown request");
        }
    }

    object? Export(string name, string ext, string label, byte[] data)
    {
        ext = Regex.Replace(ext, "[^a-z0-9]", "");
        using var d = new SaveFileDialog { FileName = Clean(name) + "." + ext, DefaultExt = ext, Filter = $"{label.Replace("|", "")}|*.{ext}", AddExtension = true, OverwritePrompt = true };
        if (d.ShowDialog(this) != DialogResult.OK) return null;
        WriteSafely(d.FileName, data);
        written.Add(d.FileName);
        return d.FileName;
    }

    static readonly string[] Pictures = [".png", ".jpg", ".jpeg", ".jfif", ".gif", ".webp", ".bmp", ".avif", ".svg", ".ico", ".heic", ".heif", ".tif", ".tiff"];
    static object ReadAny(string p) => Pictures.Contains(Path.GetExtension(p), StringComparer.OrdinalIgnoreCase) ? ReadPicture(p) : ReadProject(p);
    static object ReadPicture(string p)
    {
        if (new FileInfo(p).Length > MaxProject) throw new InvalidOperationException("The file is too large.");
        return new { name = Path.GetFileNameWithoutExtension(p), img = Convert.ToBase64String(File.ReadAllBytes(p)) };
    }

    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    /// <summary>A copied picture, or a picture file copied in Explorer.</summary>
    static object ClipboardPicture()
    {
        var seq = (long)GetClipboardSequenceNumber();
        if (Clipboard.ContainsFileDropList() && Clipboard.GetFileDropList().Cast<string>().FirstOrDefault(f => Pictures.Contains(Path.GetExtension(f), StringComparer.OrdinalIgnoreCase) && File.Exists(f)) is { } file)
            return new { seq, pic = ReadPicture(file) };
        // Browsers put a PNG beside the bitmap; it keeps transparency.
        if (Clipboard.TryGetData<MemoryStream>("PNG", out var png) && png is not null)
            return new { seq, pic = (object)new { name = "", img = Convert.ToBase64String(png.ToArray()) } };
        if (Clipboard.GetImage() is not { } image) return new { seq, pic = (object?)null };
        using (image)
        using (var m = new MemoryStream())
        {
            image.Save(m, System.Drawing.Imaging.ImageFormat.Png);
            return new { seq, pic = (object?)new { name = "", img = Convert.ToBase64String(m.ToArray()) } };
        }
    }
    static object ReadProject(string p)
    {
        if (new FileInfo(p).Length > MaxProject) throw new InvalidOperationException("The file is too large.");
        return new { name = Path.GetFileNameWithoutExtension(p), text = File.ReadAllText(p) };
    }

    // ---- Library: one .glyph file per artwork, "Name (id).glyph" ----
    // Line 1 is the scene; line 2, when there is music, is the sound. The list needs only line 1.
    static readonly Regex IdPart = new(@"\((w\d+)\)\.glyph$", RegexOptions.IgnoreCase);
    static IEnumerable<string> Find(string id) => !Regex.IsMatch(id, @"^w\d+$") || !Directory.Exists(Library) ? []
        : Directory.GetFiles(Library, "*.glyph").Where(p => IdPart.Match(p) is { Success: true } m && m.Groups[1].Value == id).ToArray();
    static object ListLibrary() => !Directory.Exists(Library) ? Array.Empty<object>()
        : Directory.GetFiles(Library, "*.glyph").Select(p => new FileInfo(p)).Where(f => IdPart.IsMatch(f.Name) && f.Length < MaxProject)
            .OrderByDescending(f => f.LastWriteTimeUtc).Take(200)
            .Select(f => (object)new { id = IdPart.Match(f.Name).Groups[1].Value, ts = new DateTimeOffset(f.LastWriteTimeUtc).ToUnixTimeMilliseconds(), text = File.ReadLines(f.FullName).FirstOrDefault() ?? "" }).ToArray();
    static object Put(string id, string name, string text)
    {
        if (!Regex.IsMatch(id, @"^w\d+$")) throw new InvalidOperationException("Bad id");
        Directory.CreateDirectory(Library);
        var target = Path.Combine(Library, $"{Clean(name)} ({id}).glyph");
        var old = Find(id).Where(p => !p.Equals(target, StringComparison.OrdinalIgnoreCase)).ToArray();
        WriteSafely(target, Encoding.UTF8.GetBytes(text));
        foreach (var p in old) File.Delete(p); // renamed: the new file already holds the artwork
        return true;
    }

    static string Clean(string name)
    {
        var s = string.Concat(name.Select(c => Path.GetInvalidFileNameChars().Contains(c) ? '-' : c)).Trim().TrimEnd('.');
        return s.Length == 0 ? "artwork" : s[..Math.Min(s.Length, 80)];
    }
    static void WriteSafely(string path, byte[] data)
    {
        var tmp = path + ".tmp";
        File.WriteAllBytes(tmp, data);
        File.Move(tmp, path, true);
    }
    static void OpenLink(string url) => Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });

    // ---- Window ----
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
    void TitleBar(string hex, bool dark)
    {
        var c = ColorTranslator.FromHtml(hex);
        int d = dark ? 1 : 0, bg = c.R | c.G << 8 | c.B << 16;
        DwmSetWindowAttribute(Handle, 20, ref d, 4);
        DwmSetWindowAttribute(Handle, 35, ref bg, 4); // Windows 11; ignored on 10
        BackColor = c;
    }
    void Full(bool on)
    {
        if (on == (FormBorderStyle == FormBorderStyle.None)) return;
        if (on) { before = WindowState; WindowState = FormWindowState.Normal; beforeBounds = Bounds; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized; }
        else { WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.Sizable; Bounds = beforeBounds; WindowState = before; }
    }
    void RememberWindow()
    {
        try
        {
            if (FormBorderStyle == FormBorderStyle.None) Full(false);
            var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            File.WriteAllText(WindowFile, JsonSerializer.Serialize(new[] { b.X, b.Y, b.Width, b.Height, WindowState == FormWindowState.Maximized ? 1 : 0 }));
        }
        catch (IOException) { }
    }
    void RestoreWindow()
    {
        try
        {
            var v = JsonSerializer.Deserialize<int[]>(File.ReadAllText(WindowFile))!;
            var r = new Rectangle(v[0], v[1], v[2], v[3]);
            if (!Screen.AllScreens.Any(s => s.WorkingArea.Contains(r.X + r.Width / 2, r.Y + 10))) return;
            StartPosition = FormStartPosition.Manual; Bounds = r;
            if (v[4] == 1) WindowState = FormWindowState.Maximized;
        }
        catch { /* first run or damaged file: keep the default size */ }
    }
}
