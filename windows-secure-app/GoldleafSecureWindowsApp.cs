using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Goldleaf ERP")]
[assembly: AssemblyDescription("Goldleaf ERP")]
[assembly: AssemblyCompany("Goldleaf ERP")]
[assembly: AssemblyProduct("Goldleaf ERP")]
[assembly: AssemblyVersion("2.39.19.12")]
[assembly: AssemblyFileVersion("2.39.19.12")]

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
    }

    internal static class NativeLanBridge
    {
        public static bool IsPrivateLanIp(string ip)
        {
            if (string.IsNullOrWhiteSpace(ip)) return false;
            IPAddress addr;
            if (!IPAddress.TryParse(ip.Trim(), out addr)) return false;
            if (addr.AddressFamily != AddressFamily.InterNetwork) return false;
            byte[] b = addr.GetAddressBytes();
            if (b.Length != 4) return false;
            if (b[0] == 10) return true;
            if (b[0] == 192 && b[1] == 168) return true;
            if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
            return false;
        }

        public static List<string> GetLocalLanSubnets()
        {
            List<string> prefixes = new List<string>();
            try
            {
                NetworkInterface[] nics = NetworkInterface.GetAllNetworkInterfaces();
                for (int i = 0; i < nics.Length; i++)
                {
                    NetworkInterface nic = nics[i];
                    if (nic.OperationalStatus != OperationalStatus.Up) continue;
                    if (nic.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                    IPInterfaceProperties props = nic.GetIPProperties();
                    foreach (UnicastIPAddressInformation uni in props.UnicastAddresses)
                    {
                        if (uni.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                        string ip = uni.Address.ToString();
                        if (!IsPrivateLanIp(ip)) continue;
                        int lastDot = ip.LastIndexOf('.');
                        if (lastDot > 0)
                        {
                            string pfx = ip.Substring(0, lastDot);
                            if (!prefixes.Contains(pfx)) prefixes.Add(pfx);
                        }
                    }
                }
            }
            catch { }
            return prefixes;
        }

        public static bool ProbeTcpPort(string ip, int port, int timeoutMs)
        {
            if (!IsPrivateLanIp(ip) || port < 1 || port > 65535) return false;
            try
            {
                using (TcpClient tcp = new TcpClient())
                {
                    IAsyncResult ar = tcp.BeginConnect(ip.Trim(), port, null, null);
                    bool signaled = ar.AsyncWaitHandle.WaitOne(timeoutMs, false);
                    if (!signaled) return false;
                    tcp.EndConnect(ar);
                    return tcp.Connected;
                }
            }
            catch
            {
                return false;
            }
        }

        public static string ScanSubnetJson(int port)
        {
            if (port < 1 || port > 65535) port = 9100;
            List<string> subnets = GetLocalLanSubnets();
            List<string> foundIps = new List<string>();
            object sync = new object();

            for (int s = 0; s < subnets.Count && s < 3; s++)
            {
                string prefix = subnets[s];
                List<Task> tasks = new List<Task>(254);
                SemaphoreSlim gate = new SemaphoreSlim(48, 48);
                for (int host = 1; host <= 254; host++)
                {
                    string candidateIp = prefix + "." + host;
                    tasks.Add(Task.Run(delegate
                    {
                        gate.Wait();
                        try
                        {
                            if (ProbeTcpPort(candidateIp, port, 240))
                            {
                                lock (sync) { foundIps.Add(candidateIp); }
                            }
                        }
                        finally
                        {
                            gate.Release();
                        }
                    }));
                }
                try { Task.WaitAll(tasks.ToArray(), 4500); } catch { }
            }

            foundIps.Sort(StringComparer.Ordinal);
            StringBuilder sb = new StringBuilder();
            sb.Append("{\"ok\":true,\"lanSupport\":true,\"subnets\":[");
            for (int i = 0; i < subnets.Count; i++)
            {
                if (i > 0) sb.Append(",");
                sb.Append("\"").Append(subnets[i]).Append("\"");
            }
            sb.Append("],\"printers\":[");
            for (int i = 0; i < foundIps.Count; i++)
            {
                if (i > 0) sb.Append(",");
                string ip = foundIps[i];
                string label = "LAN PRINTER (" + ip + (port != 9100 ? (":" + port) : "") + ")";
                sb.Append("{\"name\":\"").Append(label)
                  .Append("\",\"ip\":\"").Append(ip)
                  .Append("\",\"lanIp\":\"").Append(ip)
                  .Append("\",\"lanPort\":").Append(port)
                  .Append(",\"port\":\"").Append(ip).Append(":").Append(port)
                  .Append("\",\"connectionType\":\"LAN / Ethernet\",\"online\":true,\"isLan\":true,\"jobCount\":0}");
            }
            sb.Append("]}");
            return sb.ToString();
        }

        public static void SendRawBytes(string ip, int port, byte[] raw)
        {
            if (!IsPrivateLanIp(ip)) throw new InvalidOperationException("Enter a valid private LAN IP address (e.g. 192.168.1.100).");
            if (port < 1 || port > 65535) port = 9100;
            if (raw == null || raw.Length == 0) throw new InvalidOperationException("Empty print payload.");
            using (TcpClient tcp = new TcpClient())
            {
                tcp.NoDelay = true;
                tcp.SendTimeout = 8000;
                IAsyncResult ar = tcp.BeginConnect(ip.Trim(), port, null, null);
                if (!ar.AsyncWaitHandle.WaitOne(2200, false))
                {
                    throw new TimeoutException("LAN Printer " + ip + ":" + port + " is offline or unreachable on this network.");
                }
                tcp.EndConnect(ar);
                NetworkStream ns = tcp.GetStream();
                ns.WriteTimeout = 8000;
                int chunk = 4096;
                for (int off = 0; off < raw.Length; off += chunk)
                {
                    int len = Math.Min(chunk, raw.Length - off);
                    ns.Write(raw, off, len);
                }
                ns.Flush();
                Thread.Sleep(120);
            }
        }

        public static byte[] BuildTestSlipBytes(string shopName, string ip, int port)
        {
            string cleanShop = string.IsNullOrWhiteSpace(shopName) ? "GOLDLEAF ERP" : shopName.Trim();
            MemoryStream ms = new MemoryStream();
            byte[] init = new byte[] { 0x1B, 0x40, 0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01 };
            ms.Write(init, 0, init.Length);
            byte[] lines = Encoding.ASCII.GetBytes(
                cleanShop.ToUpperInvariant() + "\r\n"
                + "DIRECT LAN PRINTER READY\r\n"
                + "--------------------------------\r\n"
                + "Endpoint : " + ip + ":" + port + "\r\n"
                + "Time     : " + DateTime.Now.ToString("dd-MMM-yyyy hh:mm:ss tt") + "\r\n"
                + "--------------------------------\r\n\r\n\r\n\r\n"
            );
            ms.Write(lines, 0, lines.Length);
            byte[] cut = new byte[] { 0x1D, 0x56, 0x42, 0x00 };
            ms.Write(cut, 0, cut.Length);
            return ms.ToArray();
        }
    }

    internal static class Program
    {
        public const string DefaultErpUrl = "https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/";
        public const string AppVersionTag = "GoldleafWindowsApp/12";
        private static string _runtimeDir;

        [STAThread]
        private static int Main(string[] args)
        {
            try { NativeWin32.SetProcessDPIAware(); } catch { }
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)768; } catch { }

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

        public static bool IsRunningAsAdmin()
        {
            try
            {
                WindowsIdentity id = WindowsIdentity.GetCurrent();
                if (id != null)
                {
                    WindowsPrincipal p = new WindowsPrincipal(id);
                    return p.IsInRole(WindowsBuiltInRole.Administrator);
                }
            }
            catch { }
            return false;
        }

        private static void PrepareEmbeddedRuntime()
        {
            string archFolder = Environment.Is64BitProcess ? "win-x64" : "win-x86";
            string nativeDir = Path.Combine(_runtimeDir, "native-2.39.19", archFolder);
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

                using (RegistryKey protoKey = Registry.CurrentUser.CreateSubKey(@"Software\Classes\goldleaf"))
                {
                    if (protoKey != null)
                    {
                        protoKey.SetValue("", "URL:Goldleaf ERP Protocol");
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

                string desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                if (!string.IsNullOrEmpty(desktopDir) && Directory.Exists(desktopDir))
                {
                    string oldLnk = Path.Combine(desktopDir, "Goldleaf ERP Secure.lnk");
                    if (File.Exists(oldLnk))
                    {
                        try { File.Delete(oldLnk); } catch { }
                    }
                    string lnkPath = Path.Combine(desktopDir, "Goldleaf ERP.lnk");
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
                                scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "Goldleaf ERP" });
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
        private Label _statusBanner;
        private Form _waSingleTabForm;
        private WebView2 _waSingleTabWebView;
        private bool _waSingleTabLoaded = false;
        private string _pendingWaSpaUrl = null;
        private System.Windows.Forms.Timer _dwmWatchdogTimer;
        private System.Windows.Forms.Timer _recorderScanTimer;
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

            Text = "Goldleaf ERP";
            BackColor = Color.FromArgb(14, 40, 28);
            ForeColor = Color.FromArgb(248, 240, 216);
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(960, 620);
            Size = new Size(1360, 860);
            KeyPreview = true;

            try
            {
                Icon exeIcon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
                if (exeIcon != null) Icon = exeIcon;
            }
            catch { }

            // Thin top status strip instead of a full-window Dock.Fill cover so WebView2 controller bounds are never occluded (0x0) on high-DPI Windows 10/11!
            _statusBanner = new Label();
            _statusBanner.Dock = DockStyle.Top;
            _statusBanner.Height = 36;
            _statusBanner.TextAlign = ContentAlignment.MiddleCenter;
            _statusBanner.Font = new Font("Segoe UI", 10.5f, FontStyle.Bold);
            _statusBanner.ForeColor = Color.FromArgb(245, 224, 166);
            _statusBanner.BackColor = Color.FromArgb(14, 40, 28);
            _statusBanner.Text = "GOLDLEAF ERP · Connecting…";

            _webView = new WebView2();
            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.FromArgb(14, 40, 28);
            _webView.Visible = true;

            Controls.Add(_webView);
            Controls.Add(_statusBanner);

            if (_verifyDwmMode)
            {
                TopMost = true;
            }

            _dwmWatchdogTimer = new System.Windows.Forms.Timer();
            _dwmWatchdogTimer.Interval = 450;
            _dwmWatchdogTimer.Tick += delegate
            {
                if (_webViewReady || _verifyDwmMode) EnforceHardwareDisplayAffinity(false);
            };
            _dwmWatchdogTimer.Start();

            _recorderScanTimer = new System.Windows.Forms.Timer();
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
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            if (_verifyDwmMode)
            {
                EnforceHardwareDisplayAffinity(true);
                RunDwmHwndVerification();
                return;
            }
            WindowState = FormWindowState.Maximized;
            InitializeWebViewAsync();
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            if (_webViewReady) EnforceHardwareDisplayAffinity(false);
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            try
            {
                if (_webView != null && !_webView.IsDisposed)
                {
                    _webView.PerformLayout();
                }
            }
            catch { }
        }

        protected override void OnKeyDown(KeyEventArgs e)
        {
            base.OnKeyDown(e);
            try
            {
                if (_webViewReady && _webView != null && _webView.CoreWebView2 != null)
                {
                    if (e.KeyCode == Keys.F5 || (e.Control && e.KeyCode == Keys.R))
                    {
                        e.Handled = true;
                        _webView.CoreWebView2.Reload();
                    }
                }
            }
            catch { }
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

        private async Task<bool> EnsureWebView2RuntimeInstalledAsync()
        {
            try
            {
                string ver = CoreWebView2Environment.GetAvailableBrowserVersionString();
                if (!string.IsNullOrEmpty(ver)) return true;
            }
            catch { }

            // Auto-bootstrap official Microsoft Edge WebView2 Evergreen Runtime on older Windows 10 PCs!
            try
            {
                _statusBanner.Height = 76;
                _statusBanner.Text = "Installing Microsoft Edge WebView2 Runtime (one-time Windows 10 setup, ~15 seconds)…";
                Application.DoEvents();
                string setupExe = Path.Combine(Path.GetTempPath(), "MicrosoftEdgeWebView2Setup.exe");
                await Task.Run(delegate
                {
                    using (WebClient wc = new WebClient())
                    {
                        wc.DownloadFile("https://go.microsoft.com/fwlink/p/?LinkId=2124703", setupExe);
                    }
                    ProcessStartInfo psi = new ProcessStartInfo(setupExe, "/silent /install");
                    psi.UseShellExecute = true;
                    Process proc = Process.Start(psi);
                    if (proc != null) proc.WaitForExit(120000);
                });
                string verAfter = CoreWebView2Environment.GetAvailableBrowserVersionString();
                return !string.IsNullOrEmpty(verAfter);
            }
            catch
            {
                return false;
            }
        }

        private async Task<CoreWebView2Environment> CreateEnvironmentWithFallbackAsync(string browserArgs)
        {
            string suffix = Program.IsRunningAsAdmin() ? "WebView2Profile_Admin" : "WebView2Profile";
            string primaryDir = Path.Combine(_runtimeDir, suffix);
            Directory.CreateDirectory(primaryDir);
            CoreWebView2EnvironmentOptions opts = new CoreWebView2EnvironmentOptions(browserArgs);
            CoreWebView2Environment envResult = null;
            try
            {
                envResult = await CoreWebView2Environment.CreateAsync(null, primaryDir, opts);
            }
            catch { }
            if (envResult != null) return envResult;
            string fallbackDir = Path.Combine(_runtimeDir, suffix + "_" + Process.GetCurrentProcess().Id);
            Directory.CreateDirectory(fallbackDir);
            return await CoreWebView2Environment.CreateAsync(null, fallbackDir, opts);
        }

        private async void InitializeWebViewAsync()
        {
            try
            {
                bool runtimeOk = await EnsureWebView2RuntimeInstalledAsync();
                if (!runtimeOk)
                {
                    _statusBanner.Dock = DockStyle.Fill;
                    _statusBanner.Text = "Microsoft Edge WebView2 Runtime could not be installed automatically.\r\nPlease connect to the internet and reopen Goldleaf ERP.";
                    return;
                }

                // --disable-direct-composition prevents blank/black GPU DirectComposition surfaces under SetWindowDisplayAffinity(WDA_MONITOR) on Intel/AMD/Windows 10 drivers!
                // PrivateNetworkAccess flags allow HTTPS Goldleaf to talk seamlessly to 127.0.0.1:17655 local USB/WinBio Print Helper!
                string browserArgs = "--disable-direct-composition "
                    + "--disable-features=msWebOOUI,msPdfOOUI,CalculateNativeWinOcclusion,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,LocalNetworkAccessChecks "
                    + "--allow-running-insecure-content "
                    + "--autoplay-policy=no-user-gesture-required";

                if (!_webView.IsHandleCreated)
                {
                    IntPtr forceHandle = _webView.Handle;
                }

                CoreWebView2Environment env = await CreateEnvironmentWithFallbackAsync(browserArgs);
                bool needAltSession = false;
                try
                {
                    await _webView.EnsureCoreWebView2Async(env);
                }
                catch
                {
                    needAltSession = true;
                }
                if (needAltSession)
                {
                    // Profile folder locked by another running instance -> spin up clean isolated session profile
                    string altDir = Path.Combine(_runtimeDir, "WebView2Session_" + Process.GetCurrentProcess().Id);
                    Directory.CreateDirectory(altDir);
                    CoreWebView2Environment altEnv = await CoreWebView2Environment.CreateAsync(null, altDir, new CoreWebView2EnvironmentOptions(browserArgs));
                    await _webView.EnsureCoreWebView2Async(altEnv);
                }

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.UserAgent = core.Settings.UserAgent + " " + Program.AppVersionTag;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = true;
                core.Settings.AreDevToolsEnabled = !_screenProtectionEnabled;
                core.Settings.IsZoomControlEnabled = true;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;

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
  window.GoldleafLan = {
    isSupported: function() { return true; },
    scanSubnetAsync: function(port, cbId) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'LAN_SCAN', port: Number(port) || 9100, cbId: String(cbId || '') }));
    },
    checkPortAsync: function(ip, port, cbId) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'LAN_CHECK', ip: String(ip || ''), port: Number(port) || 9100, cbId: String(cbId || '') }));
    },
    printRawBase64Async: function(ip, port, base64Data, cbId) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'LAN_PRINT_RAW', ip: String(ip || ''), port: Number(port) || 9100, base64Data: String(base64Data || ''), cbId: String(cbId || '') }));
    },
    printTestSlipAsync: function(ip, port, shopName, cbId) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'LAN_TEST_SLIP', ip: String(ip || ''), port: Number(port) || 9100, shopName: String(shopName || ''), cbId: String(cbId || '') }));
    }
  };
})();";
                await core.AddScriptToExecuteOnDocumentCreatedAsync(bridgeScript);

                core.WebMessageReceived += OnWebMessageReceived;
                core.PermissionRequested += OnPermissionRequested;
                core.NewWindowRequested += OnNewWindowRequested;
                core.NavigationStarting += OnNavigationStarting;
                core.ContentLoading += OnContentLoading;
                core.NavigationCompleted += OnNavigationCompleted;

                // Activate hardware WDA_MONITOR affinity right BEFORE first ERP navigation!
                _webViewReady = true;
                EnforceHardwareDisplayAffinity(true);
                core.Navigate(_initialUrl);
            }
            catch (Exception ex)
            {
                _statusBanner.Dock = DockStyle.Fill;
                _statusBanner.Text = "Goldleaf ERP could not start WebView2.\r\n" + ex.Message;
            }
        }

        private void OnContentLoading(object sender, CoreWebView2ContentLoadingEventArgs e)
        {
            if (_statusBanner != null && _statusBanner.Visible)
            {
                _statusBanner.Visible = false;
                _webView.PerformLayout();
            }
        }

        private void DispatchLanCallback(string cbId, string jsonPayload)
        {
            if (string.IsNullOrEmpty(cbId) || !_webViewReady || _webView == null) return;
            try
            {
                BeginInvoke((MethodInvoker)delegate
                {
                    try
                    {
                        if (_webView != null && _webView.CoreWebView2 != null)
                        {
                            string js = "window.__glNativeLanCallback && window.__glNativeLanCallback('" + EscapeJsSingleQuoted(cbId) + "', " + jsonPayload + ");";
                            _webView.CoreWebView2.ExecuteScriptAsync(js);
                        }
                    }
                    catch { }
                });
            }
            catch { }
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
                    return;
                }
                if (msg.IndexOf("\"LAN_SCAN\"", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    string cbId = ExtractJsonStringField(msg, "cbId");
                    int port = ExtractJsonIntField(msg, "port", 9100);
                    Task.Run(delegate
                    {
                        string resJson = NativeLanBridge.ScanSubnetJson(port);
                        DispatchLanCallback(cbId, resJson);
                    });
                    return;
                }
                if (msg.IndexOf("\"LAN_CHECK\"", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    string cbId = ExtractJsonStringField(msg, "cbId");
                    string ip = ExtractJsonStringField(msg, "ip");
                    int port = ExtractJsonIntField(msg, "port", 9100);
                    Task.Run(delegate
                    {
                        bool on = NativeLanBridge.ProbeTcpPort(ip, port, 650);
                        DispatchLanCallback(cbId, "{\"ok\":true,\"online\":" + (on ? "true" : "false") + ",\"ip\":\"" + EscapeJson(ip) + "\",\"port\":" + port + "}");
                    });
                    return;
                }
                if (msg.IndexOf("\"LAN_PRINT_RAW\"", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    string cbId = ExtractJsonStringField(msg, "cbId");
                    string ip = ExtractJsonStringField(msg, "ip");
                    int port = ExtractJsonIntField(msg, "port", 9100);
                    string b64 = ExtractJsonStringField(msg, "base64Data");
                    Task.Run(delegate
                    {
                        try
                        {
                            byte[] raw = Convert.FromBase64String(b64);
                            NativeLanBridge.SendRawBytes(ip, port, raw);
                            DispatchLanCallback(cbId, "{\"ok\":true,\"message\":\"Printed on LAN " + EscapeJson(ip) + ":" + port + "\"}");
                        }
                        catch (Exception ex)
                        {
                            DispatchLanCallback(cbId, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.Message) + "\"}");
                        }
                    });
                    return;
                }
                if (msg.IndexOf("\"LAN_TEST_SLIP\"", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    string cbId = ExtractJsonStringField(msg, "cbId");
                    string ip = ExtractJsonStringField(msg, "ip");
                    int port = ExtractJsonIntField(msg, "port", 9100);
                    string shop = ExtractJsonStringField(msg, "shopName");
                    Task.Run(delegate
                    {
                        try
                        {
                            byte[] slip = NativeLanBridge.BuildTestSlipBytes(shop, ip, port);
                            NativeLanBridge.SendRawBytes(ip, port, slip);
                            DispatchLanCallback(cbId, "{\"ok\":true,\"message\":\"LAN Test Slip printed on " + EscapeJson(ip) + ":" + port + "\"}");
                        }
                        catch (Exception ex)
                        {
                            DispatchLanCallback(cbId, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.Message) + "\"}");
                        }
                    });
                }
            }
            catch { }
        }

        private static int ExtractJsonIntField(string json, string field, int fallback)
        {
            if (string.IsNullOrEmpty(json) || string.IsNullOrEmpty(field)) return fallback;
            string needle = "\"" + field + "\":";
            int idx = json.IndexOf(needle, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return fallback;
            int pos = idx + needle.Length;
            while (pos < json.Length && (json[pos] == ' ' || json[pos] == '"')) pos++;
            int start = pos;
            while (pos < json.Length && char.IsDigit(json[pos])) pos++;
            int val;
            if (pos > start && int.TryParse(json.Substring(start, pos - start), out val)) return val;
            return fallback;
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
            Text = "Goldleaf ERP";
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
                if (h == "drive.google.com") return true;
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

        private const string WaAutoSendJs = @"(function(){try{if(window.__glWaAutoSendIv)clearInterval(window.__glWaAutoSendIv);var tries=0,clicked=false;window.__glWaAutoSendIv=setInterval(function(){tries++;if(tries>100||clicked){clearInterval(window.__glWaAutoSendIv);return;}var box=document.querySelector('footer div[contenteditable=""true""][role=""textbox""],footer div[contenteditable=""true""],div[contenteditable=""true""][data-tab=""10""]');if(!box||!box.textContent.trim().length)return;var s=document.querySelector('span[data-icon=""wds-ic-send-filled""],span[data-icon=""send""]');var sendBtn=(s&&s.closest('button'))||document.querySelector('button[aria-label=""Send""],button[aria-label*=""Send"" i],button[data-tab=""11""]');if(sendBtn&&!sendBtn.disabled){clicked=true;clearInterval(window.__glWaAutoSendIv);setTimeout(function(){try{sendBtn.focus();sendBtn.click();}catch(e){}},220);return;}if(tries>=8){clicked=true;clearInterval(window.__glWaAutoSendIv);setTimeout(function(){try{box.focus();box.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));}catch(e){}},220);}},250);}catch(e){}})();";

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
                            string safeHref = EscapeJsSingleQuoted(spaHref);
                            string spaJs = "(function(h){var a=document.createElement('a');a.href=h;a.style.display='none';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();},120);})('" + safeHref + "');";
                            await _waSingleTabWebView.CoreWebView2.ExecuteScriptAsync(spaJs);
                            try { await _waSingleTabWebView.CoreWebView2.ExecuteScriptAsync(WaAutoSendJs); } catch { }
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
                wf.Text = "Goldleaf ERP · WhatsApp";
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
                        try { await wv.CoreWebView2.ExecuteScriptAsync(WaAutoSendJs); } catch { }
                    }
                    else if (initialNav.IndexOf("text=", StringComparison.OrdinalIgnoreCase) >= 0 || initialNav.IndexOf("phone=", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        try { await wv.CoreWebView2.ExecuteScriptAsync(WaAutoSendJs); } catch { }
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

                CoreWebView2Deferral deferral = e.GetDeferral();
                try
                {
                    Form popup = new Form();
                    popup.Text = "Goldleaf ERP";
                    popup.Size = new Size(1060, 760);
                    popup.StartPosition = FormStartPosition.CenterParent;
                    popup.BackColor = Color.FromArgb(14, 40, 28);
                    popup.Icon = this.Icon;
                    bool protect = _screenProtectionEnabled;
                    WebView2 childWv = new WebView2();
                    childWv.Dock = DockStyle.Fill;
                    popup.Controls.Add(childWv);
                    popup.Show(this);
                    IntPtr fh = childWv.Handle;
                    await childWv.EnsureCoreWebView2Async(_webView.CoreWebView2.Environment);
                    NativeWin32.SetWindowDisplayAffinity(popup.Handle, protect ? NativeWin32.WDA_MONITOR : NativeWin32.WDA_NONE);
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
            if (_statusBanner != null && _statusBanner.Visible)
            {
                _statusBanner.Visible = false;
            }
            _webView.PerformLayout();
            _webView.Focus();
            EnforceHardwareDisplayAffinity(true);

            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled && _webView.CoreWebView2 != null)
            {
                string safeTarget = EscapeJsSingleQuoted(_initialUrl);
                string errHtml = "<!doctype html><html><body style='margin:0;display:grid;place-items:center;height:100vh;background:#0e281c;color:#fdf2d0;font-family:Segoe UI,sans-serif;text-align:center'>"
                    + "<div style='max-width:400px;padding:26px;border:1.5px solid #d4af37;border-radius:16px;background:#133525'>"
                    + "<h2 style='margin:0 0 8px;color:#fde68a'>GOLDLEAF ERP</h2>"
                    + "<p style='font-size:13.5px;color:#d6e4dc;margin:0 0 16px'>Internet connection is temporarily unavailable (" + e.WebErrorStatus + "). Check Wi-Fi / LAN and click Retry.</p>"
                    + "<button onclick=\"location.href='" + safeTarget + "'\" style='padding:10px 22px;border-radius:10px;border:0;background:#d4af37;color:#0b2419;font-weight:800;font-size:14px;cursor:pointer'>Retry Connection</button>"
                    + "</div></body></html>";
                try { _webView.CoreWebView2.NavigateToString(errHtml); } catch { }
            }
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
                        string js = "try{if(window.glTriggerSecurityPinLock){window.glTriggerSecurityPinLock('Local Screen Recorder Blocked (" + safe + ")','External Windows screen recorder (" + safe + ") was detected while Goldleaf Screen Protection is active.','CRITICAL');}}catch(_){}";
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
