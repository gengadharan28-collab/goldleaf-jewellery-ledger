using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Goldleaf ERP Secure Windows Edition")]
[assembly: AssemblyDescription("Goldleaf Jewellery ERP with Hardware DWM Anti-Screen-Recording Shield")]
[assembly: AssemblyCompany("Goldleaf Jewellery ERP")]
[assembly: AssemblyProduct("Goldleaf ERP Secure")]
[assembly: AssemblyVersion("2.39.15.11")]
[assembly: AssemblyFileVersion("2.39.15.11")]

namespace GoldleafSecureWindows
{
    internal static class NativeWin32
    {
        public const uint WDA_NONE = 0x00000000;
        public const uint WDA_MONITOR = 0x00000001;
        public const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern bool SetDllDirectory(string lpPathName);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint dwAffinity);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool GetWindowDisplayAffinity(IntPtr hWnd, out uint pdwAffinity);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();

        [DllImport("dwmapi.dll")]
        public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool EnumChildWindows(IntPtr hWndParent, EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    }

    internal static class Program
    {
        public const string DefaultErpUrl = "https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/";
        public const string AppVersionTag = "GoldleafWindowsApp/11";
        private static string _runtimeDir;

        [STAThread]
        private static int Main(string[] args)
        {
            try { NativeWin32.SetProcessDPIAware(); } catch { }

            _runtimeDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Goldleaf",
                "SecureApp"
            );
            PrepareEmbeddedRuntime();

            if (args != null && args.Length > 0 && string.Equals(args[0], "--install-quiet", StringComparison.OrdinalIgnoreCase))
            {
                SelfInstallAndRegisterProtocol(true);
                return 0;
            }

            if (args != null && args.Length >= 3 && string.Equals(args[0], "--verify-dwm", StringComparison.OrdinalIgnoreCase))
            {
                return RunGui(args[1], true, args[2]);
            }

            SelfInstallAndRegisterProtocol(false);
            string targetUrl = ResolveStartupUrl(args);
            return RunGui(targetUrl, false, null);
        }

        private static void PrepareEmbeddedRuntime()
        {
            string archFolder = Environment.Is64BitProcess ? "win-x64" : "win-x86";
            string nativeDir = Path.Combine(_runtimeDir, "native-2.39.15", archFolder);
            try
            {
                Directory.CreateDirectory(nativeDir);
                string resName = Environment.Is64BitProcess ? "WebView2Loader_x64.dll" : "WebView2Loader_x86.dll";
                string loaderDest = Path.Combine(nativeDir, "WebView2Loader.dll");
                ExtractResourceIfNeeded(resName, loaderDest);
                NativeWin32.SetDllDirectory(nativeDir);
            }
            catch { }

            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e)
            {
                try
                {
                    AssemblyName an = new AssemblyName(e.Name);
                    string dllName = an.Name + ".dll";
                    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(dllName))
                    {
                        if (s == null) return null;
                        byte[] raw = new byte[s.Length];
                        int read = 0;
                        while (read < raw.Length)
                        {
                            int n = s.Read(raw, read, raw.Length - read);
                            if (n <= 0) break;
                            read += n;
                        }
                        return Assembly.Load(raw);
                    }
                }
                catch
                {
                    return null;
                }
            };
        }

        private static void ExtractResourceIfNeeded(string resourceName, string destPath)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resourceName))
            {
                if (s == null) return;
                if (File.Exists(destPath))
                {
                    FileInfo fi = new FileInfo(destPath);
                    if (fi.Length == s.Length) return;
                }
                using (FileStream fs = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.Read))
                {
                    s.CopyTo(fs);
                }
            }
        }

        public static bool IsAllowedErpUrl(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return false;
            Uri u;
            if (!Uri.TryCreate(raw.Trim(), UriKind.Absolute, out u)) return false;
            string scheme = (u.Scheme ?? "").ToLowerInvariant();
            string host = (u.Host ?? "").ToLowerInvariant();
            if (scheme == "https" && host == "gengadharan28-collab.github.io" && u.AbsolutePath.StartsWith("/goldleaf-jewellery-ledger", StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
            if ((scheme == "http" || scheme == "https") && (host == "127.0.0.1" || host == "localhost"))
            {
                return true;
            }
            return false;
        }

        private static string ResolveStartupUrl(string[] args)
        {
            if (args == null || args.Length == 0) return DefaultErpUrl;
            for (int i = 0; i < args.Length; i++)
            {
                string a = (args[i] ?? "").Trim();
                if (a.Length == 0) continue;
                if (a.StartsWith("goldleaf://", StringComparison.OrdinalIgnoreCase))
                {
                    string extracted = ExtractUrlQueryParam(a, "url");
                    if (IsAllowedErpUrl(extracted)) return extracted;
                    return DefaultErpUrl;
                }
                if (IsAllowedErpUrl(a)) return a;
            }
            return DefaultErpUrl;
        }

        private static string ExtractUrlQueryParam(string protoUri, string key)
        {
            try
            {
                int qIdx = protoUri.IndexOf('?');
                if (qIdx < 0) return "";
                string query = protoUri.Substring(qIdx + 1);
                string[] parts = query.Split('&');
                for (int i = 0; i < parts.Length; i++)
                {
                    string[] kv = parts[i].Split(new char[] { '=' }, 2);
                    if (kv.Length == 2 && string.Equals(kv[0], key, StringComparison.OrdinalIgnoreCase))
                    {
                        return Uri.UnescapeDataString(kv[1]);
                    }
                }
            }
            catch { }
            return "";
        }

        private static void SelfInstallAndRegisterProtocol(bool forceShortcut)
        {
            try
            {
                Directory.CreateDirectory(_runtimeDir);
                string currentExe = Assembly.GetExecutingAssembly().Location;
                string installedExe = Path.Combine(_runtimeDir, "Goldleaf-ERP-Secure-Windows.exe");
                if (!string.Equals(Path.GetFullPath(currentExe), Path.GetFullPath(installedExe), StringComparison.OrdinalIgnoreCase))
                {
                    try { File.Copy(currentExe, installedExe, true); } catch { installedExe = currentExe; }
                }

                // Register goldleaf:// custom URL scheme under HKCU (zero UAC admin prompt needed)
                using (RegistryKey protoKey = Registry.CurrentUser.CreateSubKey(@"Software\Classes\goldleaf"))
                {
                    if (protoKey != null)
                    {
                        protoKey.SetValue("", "URL:Goldleaf ERP Secure Protocol");
                        protoKey.SetValue("URL Protocol", "");
                        using (RegistryKey iconKey = protoKey.CreateSubKey("DefaultIcon"))
                        {
                            if (iconKey != null) iconKey.SetValue("", "\"" + installedExe + "\",0");
                        }
                        using (RegistryKey cmdKey = protoKey.CreateSubKey(@"shell\open\command"))
                        {
                            if (cmdKey != null) cmdKey.SetValue("", "\"" + installedExe + "\" \"%1\"");
                        }
                    }
                }

                // Create Desktop shortcut if missing or forced
                string desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                if (!string.IsNullOrEmpty(desktopDir) && Directory.Exists(desktopDir))
                {
                    string lnkPath = Path.Combine(desktopDir, "Goldleaf ERP Secure.lnk");
                    if (forceShortcut || !File.Exists(lnkPath))
                    {
                        Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                        if (shellType != null)
                        {
                            object shell = Activator.CreateInstance(shellType);
                            object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
                            if (shortcut != null)
                            {
                                Type scType = shortcut.GetType();
                                scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { installedExe });
                                scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { Path.GetDirectoryName(installedExe) });
                                scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "Goldleaf Jewellery ERP · Hardware Screen-Recording Protected Edition" });
                                scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { installedExe + ",0" });
                                scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
                            }
                        }
                    }
                }
            }
            catch { }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static int RunGui(string targetUrl, bool verifyDwmMode, string verifyOutJson)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (SecureErpForm form = new SecureErpForm(targetUrl, verifyDwmMode, verifyOutJson, _runtimeDir))
            {
                Application.Run(form);
                return form.ExitCode;
            }
        }
    }

    internal sealed class SecureErpForm : Form
    {
        private static readonly HashSet<string> AlwaysBlockedRecorders = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "snippingtool", "screenclippinghost", "screensketch",
            "obs64", "obs32", "obs",
            "sharex", "bdcam", "bandicam",
            "camrecorder", "camtasiastudio", "camtasiarecorder",
            "loom", "screenrec", "icecreamscreenrecorder",
            "flashbackrecorder", "debut", "xsplit.core",
            "fraps", "dxtory", "apowerrec", "movaviscreenrecorder",
            "greenshot", "lightshot", "picpick", "flameshot", "gyazo",
            "simplescreenrecorder", "kazam", "action"
        };

        private readonly string _initialUrl;
        private readonly bool _verifyDwmMode;
        private readonly string _verifyOutJson;
        private readonly string _runtimeDir;

        private WebView2 _webView;
        private Label _loadingLabel;
        private Form _waSingleTabForm;
        private WebView2 _waSingleTabWebView;
        private bool _waSingleTabLoaded = false;
        private string _pendingWaSpaUrl = null;
        private Timer _dwmWatchdogTimer;
        private Timer _recorderScanTimer;
        private bool _screenProtectionEnabled = true;
        private bool _webViewReady = false;
        private readonly Dictionary<string, DateTime> _lastRecorderAlertAt = new Dictionary<string, DateTime>(StringComparer.OrdinalIgnoreCase);

        public int ExitCode { get; private set; }

        public SecureErpForm(string initialUrl, bool verifyDwmMode, string verifyOutJson, string runtimeDir)
        {
            _initialUrl = string.IsNullOrWhiteSpace(initialUrl) ? Program.DefaultErpUrl : initialUrl;
            _verifyDwmMode = verifyDwmMode;
            _verifyOutJson = verifyOutJson;
            _runtimeDir = runtimeDir;
            ExitCode = 0;

            Text = "Goldleaf ERP · Secure Edition (Universal Screen-Recording Shield Active)";
            BackColor = Color.FromArgb(14, 40, 28);
            ForeColor = Color.FromArgb(248, 240, 216);
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(960, 620);
            Size = new Size(1360, 860);
            if (!_verifyDwmMode)
            {
                WindowState = FormWindowState.Maximized;
            }

            try
            {
                Icon exeIcon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
                if (exeIcon != null) Icon = exeIcon;
            }
            catch { }

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.FromArgb(14, 40, 28);
            _webView.Visible = true;
            Controls.Add(_webView);

            _loadingLabel = new Label();
            _loadingLabel.Dock = DockStyle.Fill;
            _loadingLabel.TextAlign = ContentAlignment.MiddleCenter;
            _loadingLabel.Font = new Font("Segoe UI", 12.5f, FontStyle.Bold);
            _loadingLabel.ForeColor = Color.FromArgb(245, 224, 166);
            _loadingLabel.BackColor = Color.FromArgb(14, 40, 28);
            _loadingLabel.Text = "GOLDLEAF · JEWELLERY ERP\r\nInitializing Hardware Anti-Screen-Recording Shield…";
            Controls.Add(_loadingLabel);
            _loadingLabel.BringToFront();

            if (_verifyDwmMode)
            {
                TopMost = true;
            }

            _dwmWatchdogTimer = new Timer();
            _dwmWatchdogTimer.Interval = 450;
            _dwmWatchdogTimer.Tick += delegate { EnforceHardwareDisplayAffinity(false); };
            _dwmWatchdogTimer.Start();

            _recorderScanTimer = new Timer();
            _recorderScanTimer.Interval = 750;
            _recorderScanTimer.Tick += delegate { ScanLocalRecorderProcesses(); };
            if (!_verifyDwmMode)
            {
                _recorderScanTimer.Start();
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            TryEnableDarkTitleBar();
            EnforceHardwareDisplayAffinity(true);
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            EnforceHardwareDisplayAffinity(true);
            if (_verifyDwmMode)
            {
                RunDwmHwndVerification();
                return;
            }
            InitializeWebViewAsync();
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            EnforceHardwareDisplayAffinity(false);
        }

        private void TryEnableDarkTitleBar()
        {
            try
            {
                int useDark = 1;
                NativeWin32.DwmSetWindowAttribute(Handle, NativeWin32.DWMWA_USE_IMMERSIVE_DARK_MODE, ref useDark, sizeof(int));
            }
            catch { }
        }

        public bool EnforceHardwareDisplayAffinity(bool forceApply)
        {
            if (!IsHandleCreated || Handle == IntPtr.Zero) return false;
            uint desired = _screenProtectionEnabled ? NativeWin32.WDA_MONITOR : NativeWin32.WDA_NONE;
            uint current = 0;
            bool got = NativeWin32.GetWindowDisplayAffinity(Handle, out current);
            bool ok = true;
            if (forceApply || !got || current != desired)
            {
                ok = NativeWin32.SetWindowDisplayAffinity(Handle, desired);
            }
            return ok;
        }

        private async void InitializeWebViewAsync()
        {
            try
            {
                string userDataDir = Path.Combine(_runtimeDir, "WebView2Profile");
                Directory.CreateDirectory(userDataDir);
                CoreWebView2EnvironmentOptions envOpts = new CoreWebView2EnvironmentOptions(
                    "--disable-features=msWebOOUI,msPdfOOUI --autoplay-policy=no-user-gesture-required"
                );
                if (!_webView.IsHandleCreated)
                {
                    IntPtr forceHandle = _webView.Handle;
                }
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userDataDir, envOpts);
                await _webView.EnsureCoreWebView2Async(env);

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.UserAgent = core.Settings.UserAgent + " " + Program.AppVersionTag;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = true;
                core.Settings.AreDevToolsEnabled = !_screenProtectionEnabled;
                core.Settings.IsZoomControlEnabled = true;

                string bridgeScript = @"
(function(){
  window.__glWindowsHardwareProtected = true;
  window.__glNativeSingleTabWhatsApp = true;
  window.GoldleafSecurity = {
    isHardwareProtected: function() { return true; },
    getPlatform: function() { return 'windows-dwm-wda-monitor'; },
    setScreenProtection: function(enabled) {
      try {
        if (window.chrome && window.chrome.webview) {
          window.chrome.webview.postMessage(JSON.stringify({ type: 'SET_SCREEN_PROTECTION', enabled: !!enabled }));
        }
      } catch (_) {}
    },
    openSingleWhatsApp: function(phone, text, url) {
      try {
        if (window.chrome && window.chrome.webview) {
          window.chrome.webview.postMessage(JSON.stringify({
            type: 'OPEN_SINGLE_WHATSAPP',
            phone: String(phone || ''),
            text: String(text || ''),
            url: String(url || '')
          }));
          return true;
        }
      } catch (_) {}
      return false;
    }
  };
})();";
                await core.AddScriptToExecuteOnDocumentCreatedAsync(bridgeScript);

                core.WebMessageReceived += OnWebMessageReceived;
                core.PermissionRequested += OnPermissionRequested;
                core.NewWindowRequested += OnNewWindowRequested;
                core.NavigationStarting += OnNavigationStarting;
                core.NavigationCompleted += OnNavigationCompleted;

                _webViewReady = true;
                EnforceHardwareDisplayAffinity(true);
                core.Navigate(_initialUrl);
            }
            catch (Exception ex)
            {
                if (_verifyDwmMode && !string.IsNullOrEmpty(_verifyOutJson))
                {
                    File.WriteAllText(_verifyOutJson, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.ToString()) + "\"}", Encoding.UTF8);
                    ExitCode = 2;
                    Close();
                    return;
                }
                _loadingLabel.Text = "Microsoft Edge WebView2 Runtime is required.\r\nError: " + ex.Message;
            }
        }

        private void OnWebMessageReceived(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                string msg = e.TryGetWebMessageAsString();
                if (string.IsNullOrEmpty(msg)) return;
                if (msg.IndexOf("SET_SCREEN_PROTECTION", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    bool enable = msg.IndexOf("\"enabled\":false", StringComparison.OrdinalIgnoreCase) < 0
                        && msg.IndexOf("\"enabled\": false", StringComparison.OrdinalIgnoreCase) < 0;
                    SetScreenProtectionState(enable);
                    return;
                }
                if (msg.IndexOf("OPEN_SINGLE_WHATSAPP", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    string url = ExtractJsonStringField(msg, "url");
                    OpenOrReuseSingleWhatsAppTab(string.IsNullOrEmpty(url) ? "https://web.whatsapp.com/" : url);
                }
            }
            catch { }
        }

        private static string ExtractJsonStringField(string json, string field)
        {
            if (string.IsNullOrEmpty(json) || string.IsNullOrEmpty(field)) return "";
            string needle = "\"" + field + "\":\"";
            int idx = json.IndexOf(needle, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return "";
            int pos = idx + needle.Length;
            StringBuilder sb = new StringBuilder();
            while (pos < json.Length)
            {
                char ch = json[pos++];
                if (ch == '\\' && pos < json.Length)
                {
                    char esc = json[pos++];
                    if (esc == 'n') sb.Append('\n');
                    else if (esc == 'r') sb.Append('\r');
                    else if (esc == 't') sb.Append('\t');
                    else if (esc == '"') sb.Append('"');
                    else if (esc == '\\') sb.Append('\\');
                    else if (esc == 'u' && pos + 4 <= json.Length)
                    {
                        int code;
                        if (int.TryParse(json.Substring(pos, 4), System.Globalization.NumberStyles.HexNumber, null, out code))
                        {
                            sb.Append((char)code);
                            pos += 4;
                        }
                    }
                    else sb.Append(esc);
                }
                else if (ch == '"')
                {
                    break;
                }
                else
                {
                    sb.Append(ch);
                }
            }
            return sb.ToString();
        }

        private void SetScreenProtectionState(bool enabled)
        {
            _screenProtectionEnabled = enabled;
            EnforceHardwareDisplayAffinity(true);
            Text = enabled
                ? "Goldleaf ERP · Secure Edition (Universal Screen-Recording Shield Active)"
                : "Goldleaf ERP · Secure Edition (Screen Protection Off)";
            try
            {
                if (_webView != null && _webView.CoreWebView2 != null)
                {
                    _webView.CoreWebView2.Settings.AreDevToolsEnabled = !enabled;
                }
            }
            catch { }
        }

        private void OnPermissionRequested(object sender, CoreWebView2PermissionRequestedEventArgs e)
        {
            try
            {
                if (Program.IsAllowedErpUrl(e.Uri))
                {
                    if (e.PermissionKind == CoreWebView2PermissionKind.Camera ||
                        e.PermissionKind == CoreWebView2PermissionKind.Microphone ||
                        e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ||
                        e.PermissionKind == CoreWebView2PermissionKind.Notifications)
                    {
                        e.State = CoreWebView2PermissionState.Allow;
                    }
                }
            }
            catch { }
        }

        private static bool IsWhatsAppWebUrl(string uri)
        {
            if (string.IsNullOrWhiteSpace(uri)) return false;
            Uri u;
            if (!Uri.TryCreate(uri.Trim(), UriKind.Absolute, out u)) return false;
            string h = (u.Host ?? "").ToLowerInvariant();
            return h == "web.whatsapp.com" || h == "api.whatsapp.com" || h == "wa.me";
        }

        private static bool ShouldOpenExternally(string uri)
        {
            if (string.IsNullOrWhiteSpace(uri)) return false;
            string low = uri.Trim().ToLowerInvariant();
            if (low.StartsWith("whatsapp:") || low.StartsWith("mailto:") || low.StartsWith("tel:")) return true;
            Uri u;
            if (Uri.TryCreate(uri, UriKind.Absolute, out u))
            {
                string h = (u.Host ?? "").ToLowerInvariant();
                if (h == "drive.google.com")
                {
                    return true;
                }
            }
            return false;
        }

        private static string ConvertToWaSpaApiHref(string rawUri)
        {
            if (string.IsNullOrWhiteSpace(rawUri)) return "";
            try
            {
                Uri u;
                if (!Uri.TryCreate(rawUri.Trim(), UriKind.Absolute, out u)) return "";
                string q = u.Query ?? "";
                if (u.Host.Equals("wa.me", StringComparison.OrdinalIgnoreCase))
                {
                    string digits = (u.AbsolutePath ?? "").Trim('/');
                    if (digits.Length > 0)
                    {
                        string extra = q.StartsWith("?") ? ("&" + q.Substring(1)) : "";
                        return "https://api.whatsapp.com/send?phone=" + digits + extra;
                    }
                }
                if (q.IndexOf("phone=", StringComparison.OrdinalIgnoreCase) >= 0 || q.IndexOf("text=", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    return "https://api.whatsapp.com/send" + q;
                }
            }
            catch { }
            return "";
        }

        private async void OpenOrReuseSingleWhatsAppTab(string targetUri)
        {
            try
            {
                string spaHref = ConvertToWaSpaApiHref(targetUri);
                string initialNav = string.IsNullOrEmpty(spaHref)
                    ? "https://web.whatsapp.com/"
                    : targetUri.Replace("https://api.whatsapp.com/send", "https://web.whatsapp.com/send");
                if (initialNav.StartsWith("https://wa.me/", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrEmpty(spaHref))
                {
                    initialNav = spaHref.Replace("https://api.whatsapp.com/send", "https://web.whatsapp.com/send");
                }

                if (_waSingleTabForm != null && !_waSingleTabForm.IsDisposed && _waSingleTabWebView != null && _waSingleTabWebView.CoreWebView2 != null)
                {
                    if (_waSingleTabForm.WindowState == FormWindowState.Minimized)
                    {
                        _waSingleTabForm.WindowState = FormWindowState.Normal;
                    }
                    _waSingleTabForm.Show();
                    _waSingleTabForm.BringToFront();
                    _waSingleTabForm.Activate();

                    if (!string.IsNullOrEmpty(spaHref))
                    {
                        if (_waSingleTabLoaded)
                        {
                            // In-place SPA chat switch inside WhatsApp Web — ZERO page reload, ZERO new tab!
                            string safeHref = EscapeJsSingleQuoted(spaHref);
                            string spaJs = "(function(h){var a=document.createElement('a');a.href=h;a.style.display='none';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();},120);})('" + safeHref + "');";
                            await _waSingleTabWebView.CoreWebView2.ExecuteScriptAsync(spaJs);
                        }
                        else
                        {
                            _pendingWaSpaUrl = spaHref;
                        }
                    }
                    return;
                }

                _waSingleTabLoaded = false;
                _pendingWaSpaUrl = null;
                Form wf = new Form();
                wf.Text = "Goldleaf ERP · WhatsApp Web (Single Persistent Tab — Zero Reload)";
                wf.Size = new Size(1180, 820);
                wf.MinimumSize = new Size(820, 560);
                wf.StartPosition = FormStartPosition.CenterScreen;
                wf.BackColor = Color.FromArgb(17, 27, 33);
                wf.Icon = this.Icon;
                wf.FormClosed += delegate
                {
                    _waSingleTabForm = null;
                    _waSingleTabWebView = null;
                    _waSingleTabLoaded = false;
                };

                WebView2 wv = new WebView2();
                wv.Dock = DockStyle.Fill;
                wv.DefaultBackgroundColor = Color.FromArgb(17, 27, 33);
                wf.Controls.Add(wv);

                _waSingleTabForm = wf;
                _waSingleTabWebView = wv;
                wf.Show();
                wf.BringToFront();

                IntPtr forceH = wv.Handle;
                await wv.EnsureCoreWebView2Async(_webView.CoreWebView2.Environment);
                // Use clean Chromium UA (without custom token) so WhatsApp Web always accepts modern Chrome
                wv.CoreWebView2.Settings.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
                wv.CoreWebView2.Settings.IsStatusBarEnabled = false;
                wv.CoreWebView2.NavigationCompleted += async delegate
                {
                    _waSingleTabLoaded = true;
                    if (!string.IsNullOrEmpty(_pendingWaSpaUrl))
                    {
                        string nextSpa = _pendingWaSpaUrl;
                        _pendingWaSpaUrl = null;
                        string safeHref = EscapeJsSingleQuoted(nextSpa);
                        string spaJs = "(function(h){var a=document.createElement('a');a.href=h;a.style.display='none';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();},120);})('" + safeHref + "');";
                        try { await wv.CoreWebView2.ExecuteScriptAsync(spaJs); } catch { }
                    }
                };
                wv.CoreWebView2.Navigate(initialNav);
            }
            catch { }
        }

        private void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            try
            {
                if (IsWhatsAppWebUrl(e.Uri))
                {
                    e.Cancel = true;
                    OpenOrReuseSingleWhatsAppTab(e.Uri);
                    return;
                }
                if (ShouldOpenExternally(e.Uri))
                {
                    e.Cancel = true;
                    Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true });
                }
            }
            catch { }
        }

        private async void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            try
            {
                string uri = e.Uri ?? "";
                if (IsWhatsAppWebUrl(uri))
                {
                    e.Handled = true;
                    OpenOrReuseSingleWhatsAppTab(uri);
                    return;
                }
                if (ShouldOpenExternally(uri))
                {
                    e.Handled = true;
                    Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
                    return;
                }

                // Open internal print popups (about:blank) & Goldleaf links in a hardware-protected child window
                CoreWebView2Deferral deferral = e.GetDeferral();
                try
                {
                    Form popup = new Form();
                    popup.Text = "Goldleaf ERP · Secure Window";
                    popup.Size = new Size(1060, 760);
                    popup.StartPosition = FormStartPosition.CenterParent;
                    popup.BackColor = Color.FromArgb(14, 40, 28);
                    popup.Icon = this.Icon;
                    bool protect = _screenProtectionEnabled;
                    popup.HandleCreated += delegate
                    {
                        NativeWin32.SetWindowDisplayAffinity(popup.Handle, protect ? NativeWin32.WDA_MONITOR : NativeWin32.WDA_NONE);
                    };
                    WebView2 childWv = new WebView2();
                    childWv.Dock = DockStyle.Fill;
                    popup.Controls.Add(childWv);
                    popup.Show(this);
                    NativeWin32.SetWindowDisplayAffinity(popup.Handle, protect ? NativeWin32.WDA_MONITOR : NativeWin32.WDA_NONE);
                    await childWv.EnsureCoreWebView2Async(_webView.CoreWebView2.Environment);
                    childWv.CoreWebView2.Settings.AreDevToolsEnabled = !protect;
                    childWv.CoreWebView2.WindowCloseRequested += delegate { try { popup.Close(); } catch { } };
                    e.NewWindow = childWv.CoreWebView2;
                    e.Handled = true;
                }
                finally
                {
                    deferral.Complete();
                }
            }
            catch { }
        }

        private void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            _loadingLabel.Visible = false;
            _webView.BringToFront();
            EnforceHardwareDisplayAffinity(true);
        }

        private void RunDwmHwndVerification()
        {
            try
            {
                bool setOn = EnforceHardwareDisplayAffinity(true);
                uint affOn = 0;
                bool gotOn = NativeWin32.GetWindowDisplayAffinity(Handle, out affOn);
                string wvVer = "";
                try { wvVer = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch (Exception vex) { wvVer = "ERR:" + vex.Message; }

                SetScreenProtectionState(false);
                uint affOff = 0;
                NativeWin32.GetWindowDisplayAffinity(Handle, out affOff);

                SetScreenProtectionState(true);
                uint affReOn = 0;
                NativeWin32.GetWindowDisplayAffinity(Handle, out affReOn);

                string json = "{"
                    + "\"ok\":" + ((setOn && gotOn && affOn == NativeWin32.WDA_MONITOR && affOff == NativeWin32.WDA_NONE && affReOn == NativeWin32.WDA_MONITOR) ? "true" : "false") + ","
                    + "\"affinityOn\":" + affOn + ","
                    + "\"affinityOff\":" + affOff + ","
                    + "\"affinityReOn\":" + affReOn + ","
                    + "\"isWdaMonitor\":" + (affOn == NativeWin32.WDA_MONITOR ? "true" : "false") + ","
                    + "\"webView2RuntimeVersion\":\"" + EscapeJson(wvVer) + "\""
                    + "}";
                File.WriteAllText(_verifyOutJson, json, Encoding.UTF8);
                ExitCode = (affOn == NativeWin32.WDA_MONITOR && affReOn == NativeWin32.WDA_MONITOR) ? 0 : 3;
            }
            catch (Exception ex)
            {
                File.WriteAllText(_verifyOutJson, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.ToString()) + "\"}", Encoding.UTF8);
                ExitCode = 4;
            }
            finally
            {
                Close();
            }
        }

        private void ScanLocalRecorderProcesses()
        {
            if (!_screenProtectionEnabled || !_webViewReady || _webView == null || _webView.CoreWebView2 == null)
            {
                return;
            }
            try
            {
                Process[] procs = Process.GetProcesses();
                string detectedRecorder = null;
                for (int i = 0; i < procs.Length; i++)
                {
                    Process p = procs[i];
                    try
                    {
                        string name = p.ProcessName ?? "";
                        if (name.Length == 0) continue;
                        if (AlwaysBlockedRecorders.Contains(name))
                        {
                            detectedRecorder = name;
                            break;
                        }
                        if (string.Equals(name, "GameBar", StringComparison.OrdinalIgnoreCase) && p.MainWindowHandle != IntPtr.Zero)
                        {
                            detectedRecorder = "Xbox Game Bar Recorder";
                            break;
                        }
                    }
                    catch { }
                    finally
                    {
                        try { p.Dispose(); } catch { }
                    }
                }

                if (!string.IsNullOrEmpty(detectedRecorder))
                {
                    EnforceHardwareDisplayAffinity(true);
                    DateTime now = DateTime.UtcNow;
                    DateTime lastAt;
                    if (!_lastRecorderAlertAt.TryGetValue(detectedRecorder, out lastAt) || (now - lastAt).TotalSeconds >= 6.0)
                    {
                        _lastRecorderAlertAt[detectedRecorder] = now;
                        string safe = EscapeJsSingleQuoted(detectedRecorder);
                        string js = "try{if(window.glTriggerSecurityPinLock){window.glTriggerSecurityPinLock('Local Screen Recorder Blocked (" + safe + ")','External Windows screen recorder (" + safe + ") was detected while Goldleaf Screen Protection is active. Hardware DWM blackout enforced & screen locked.','CRITICAL');}}catch(_){}";
                        _webView.CoreWebView2.ExecuteScriptAsync(js);
                    }
                }
            }
            catch { }
        }

        private static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ");
        }

        private static string EscapeJsSingleQuoted(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("'", "\\'").Replace("\r", "").Replace("\n", "");
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                if (_dwmWatchdogTimer != null) { _dwmWatchdogTimer.Stop(); _dwmWatchdogTimer.Dispose(); }
                if (_recorderScanTimer != null) { _recorderScanTimer.Stop(); _recorderScanTimer.Dispose(); }
                if (_webView != null) { _webView.Dispose(); }
            }
            base.Dispose(disposing);
        }
    }
}
