param([int]$Port = 17655)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Collections.Generic;
using System.Collections.Concurrent;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.Runtime.InteropServices;
using System.Threading;

public class GoldleafHttpReq {
  public TcpClient Client;
  public NetworkStream Stream;
  public string Method;
  public string Path;
  public string Body;
  public string Origin;
}

public class GoldleafHttpServer {
  private readonly TcpListener _listener;
  private readonly BlockingCollection<GoldleafHttpReq> _queue = new BlockingCollection<GoldleafHttpReq>(128);
  private volatile bool _running = true;

  public static bool IsAllowedOrigin(string origin) {
    if (string.IsNullOrWhiteSpace(origin)) return true; // Local non-browser CLI/loopback probe
    string o = origin.Trim().TrimEnd('/').ToLowerInvariant();
    if (o == "https://gengadharan28-collab.github.io") return true;
    if (o.StartsWith("http://127.0.0.1") || o.StartsWith("http://localhost") || o.StartsWith("https://localhost")) return true;
    return false;
  }

  public static bool IsPrivateLanIp(string ip) {
    if (string.IsNullOrWhiteSpace(ip)) return false;
    IPAddress addr;
    if (!IPAddress.TryParse(ip.Trim(), out addr)) return false;
    byte[] b = addr.GetAddressBytes();
    if (b.Length != 4) return false;
    if (b[0] == 10) return true;
    if (b[0] == 192 && b[1] == 168) return true;
    if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
    return false;
  }

  public GoldleafHttpServer(int port) {
    // Bound STRICTLY to 127.0.0.1 loopback (never exposed on Wi-Fi / LAN / Internet)
    _listener = new TcpListener(IPAddress.Loopback, port);
    _listener.Start(64);
    var acceptThread = new Thread(AcceptLoop) { IsBackground = true };
    acceptThread.Start();
  }

  private void AcceptLoop() {
    while (_running) {
      TcpClient client = null;
      try {
        client = _listener.AcceptTcpClient();
        ThreadPool.QueueUserWorkItem(HandleSocket, client);
      } catch {
        if (!_running) break;
        if (client != null) { try { client.Close(); } catch {} }
      }
    }
  }

  private static int FindHeaderEnd(byte[] data, int count) {
    for (int i = 0; i <= count - 4; i++) {
      if (data[i] == 13 && data[i + 1] == 10 && data[i + 2] == 13 && data[i + 3] == 10) return i;
    }
    return -1;
  }

  private void HandleSocket(object state) {
    var client = (TcpClient)state;
    bool handedOff = false;
    try {
      client.NoDelay = true;
      client.ReceiveTimeout = 2500;
      client.SendTimeout = 8000;
      var stream = client.GetStream();
      stream.ReadTimeout = 2500;
      stream.WriteTimeout = 8000;

      var buf = new byte[65536];
      var ms = new MemoryStream();
      int headerEnd = -1;
      while (headerEnd < 0) {
        int n = stream.Read(buf, 0, buf.Length);
        if (n <= 0) return;
        ms.Write(buf, 0, n);
        if (ms.Length > 1048576) return;
        byte[] arr = ms.GetBuffer();
        headerEnd = FindHeaderEnd(arr, (int)ms.Length);
      }
      byte[] raw = ms.GetBuffer();
      int totalLen = (int)ms.Length;
      string header = Encoding.ASCII.GetString(raw, 0, headerEnd);
      string[] headerLines = header.Split(new[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries);
      if (headerLines.Length == 0) return;
      string[] parts = headerLines[0].Split(' ');
      if (parts.Length < 2) return;
      string method = parts[0];
      string path = parts[1];
      int contentLength = 0;
      string origin = "";
      string secFetchSite = "";
      for (int i = 1; i < headerLines.Length; i++) {
        string line = headerLines[i];
        if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) {
          int.TryParse(line.Substring(15).Trim(), out contentLength);
        } else if (line.StartsWith("Origin:", StringComparison.OrdinalIgnoreCase)) {
          origin = line.Substring(7).Trim();
        } else if (line.StartsWith("Sec-Fetch-Site:", StringComparison.OrdinalIgnoreCase)) {
          secFetchSite = line.Substring(15).Trim().ToLowerInvariant();
        }
      }

      // Cyber Shield: Reject unauthorized external origins & suspicious cross-site browser requests
      bool originOk = IsAllowedOrigin(origin) && !(string.IsNullOrWhiteSpace(origin) && secFetchSite == "cross-site");
      if (!originOk) {
        WriteResponse(stream, 403, "{\"ok\":false,\"error\":\"Blocked by Goldleaf Origin Security Shield\"}", "application/json", "");
        return;
      }

      if (contentLength > 14 * 1024 * 1024) {
        WriteResponse(stream, 413, "{\"ok\":false,\"error\":\"Payload exceeds 14MB security cap\"}", "application/json", origin);
        return;
      }
      int bodyStart = headerEnd + 4;
      stream.ReadTimeout = 10000;
      while ((totalLen - bodyStart) < contentLength) {
        int n = stream.Read(buf, 0, buf.Length);
        if (n <= 0) break;
        ms.Write(buf, 0, n);
        totalLen = (int)ms.Length;
      }
      string body = contentLength > 0 ? Encoding.UTF8.GetString(ms.GetBuffer(), bodyStart, Math.Min(contentLength, Math.Max(0, totalLen - bodyStart))) : "";

      if (string.Equals(method, "OPTIONS", StringComparison.OrdinalIgnoreCase)) {
        WriteResponse(stream, 200, "{\"ok\":true}", "application/json", origin);
        return;
      }

      var req = new GoldleafHttpReq { Client = client, Stream = stream, Method = method, Path = path, Body = body, Origin = origin };
      if (_queue.TryAdd(req, 3000)) {
        handedOff = true;
      }
    } catch {
    } finally {
      if (!handedOff) { try { client.Close(); } catch {} }
    }
  }

  public GoldleafHttpReq Take() { return _queue.Take(); }

  public static void WriteResponse(NetworkStream stream, int status, string body, string contentType, string origin = "") {
    string reason = status == 200 ? "OK" : (status == 403 ? "Forbidden" : (status == 429 ? "Too Many Requests" : "Error"));
    byte[] bodyBytes = Encoding.UTF8.GetBytes(body ?? "");
    string allowOrigin = (!string.IsNullOrWhiteSpace(origin) && IsAllowedOrigin(origin))
      ? origin.Trim()
      : "https://gengadharan28-collab.github.io";
    string head = "HTTP/1.1 " + status + " " + reason + "\r\n"
      + "Content-Type: " + (contentType ?? "application/json") + "; charset=utf-8\r\n"
      + "Content-Length: " + bodyBytes.Length + "\r\n"
      + "Access-Control-Allow-Origin: " + allowOrigin + "\r\n"
      + "Vary: Origin\r\n"
      + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
      + "Access-Control-Allow-Headers: Content-Type, Access-Control-Request-Private-Network\r\n"
      + "Access-Control-Allow-Private-Network: true\r\n"
      + "X-Content-Type-Options: nosniff\r\n"
      + "X-Frame-Options: DENY\r\n"
      + "Referrer-Policy: no-referrer\r\n"
      + "Cache-Control: no-store\r\n"
      + "Connection: close\r\n\r\n";
    byte[] headBytes = Encoding.ASCII.GetBytes(head);
    stream.Write(headBytes, 0, headBytes.Length);
    if (bodyBytes.Length > 0) stream.Write(bodyBytes, 0, bodyBytes.Length);
    stream.Flush();
  }

  public void Stop() {
    _running = false;
    try { _listener.Stop(); } catch {}
    try { _queue.CompleteAdding(); } catch {}
  }
}

public static class GoldleafRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public class DOC_INFO_1 {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }
  [DllImport("winspool.drv", SetLastError=true, CharSet=CharSet.Unicode)]
  static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);
  [DllImport("winspool.drv", SetLastError=true)]
  static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError=true, CharSet=CharSet.Unicode)]
  static extern int StartDocPrinter(IntPtr hPrinter, int level, [In] DOC_INFO_1 di);
  [DllImport("winspool.drv", SetLastError=true)]
  static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError=true)]
  static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError=true)]
  static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError=true)]
  static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);
  public static void Send(string printer, byte[] data) {
    IntPtr h;
    if(!OpenPrinter(printer,out h,IntPtr.Zero)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
    try {
      var di=new DOC_INFO_1{pDocName="Goldleaf 80mm Receipt",pDataType="RAW"};
      if(StartDocPrinter(h,1,di)==0) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
      try {
        if(!StartPagePrinter(h)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
        try {
          const int chunkSize = 16384;
          int offset = 0;
          while(offset < data.Length) {
            int count = Math.Min(chunkSize, data.Length - offset);
            byte[] chunk = new byte[count];
            Buffer.BlockCopy(data, offset, chunk, 0, count);
            int written;
            if(!WritePrinter(h,chunk,count,out written) || written<=0) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
            offset += written;
          }
        } finally { EndPagePrinter(h); }
      } finally { EndDocPrinter(h); }
    } finally { ClosePrinter(h); }
  }
}

public static class GoldleafDriverPrinter {
  public static Bitmap ToSharpMonochrome(Image source, int targetW = 560) {
    // Exact 1:1 native 203-DPI print head mapping (560 dots = 70.0mm centered symmetrically in 576-dot 72mm head; 384 dots = 48.0mm for 58mm).
    // When source is already exact targetW, copy 1:1 with NearestNeighbor (zero resampling distortion).
    // Balanced threshold (160) keeps Modal View Consolas 400 strokes razor-sharp without ink bloating.
    bool sameW = (source.Width == targetW);
    int targetH = sameW ? source.Height : Math.Max(1, (int)Math.Ceiling(source.Height * (targetW / (double)Math.Max(1, source.Width))));
    Bitmap bitmap=new Bitmap(targetW,targetH,PixelFormat.Format24bppRgb);
    bitmap.SetResolution(203f, 203f);
    using(Graphics graphics=Graphics.FromImage(bitmap)) {
      graphics.Clear(Color.White);
      graphics.InterpolationMode=sameW
        ? System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor
        : System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      graphics.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
      graphics.SmoothingMode=sameW
        ? System.Drawing.Drawing2D.SmoothingMode.None
        : System.Drawing.Drawing2D.SmoothingMode.HighQuality;
      graphics.DrawImage(source,0,0,targetW,targetH);
    }
    Rectangle rect=new Rectangle(0,0,bitmap.Width,bitmap.Height);
    BitmapData data=bitmap.LockBits(rect,ImageLockMode.ReadWrite,PixelFormat.Format24bppRgb);
    try {
      int stride=Math.Abs(data.Stride);
      int length=stride*bitmap.Height;
      byte[] pixels=new byte[length];
      Marshal.Copy(data.Scan0,pixels,0,length);
      for(int y=0;y<bitmap.Height;y++) {
        int row=y*stride;
        for(int x=0;x<bitmap.Width;x++) {
          int i=row+x*3;
          int luma=(pixels[i]*114+pixels[i+1]*587+pixels[i+2]*299)/1000;
          byte value=(byte)(luma<170?0:255);
          pixels[i]=pixels[i+1]=pixels[i+2]=value;
        }
      }
      Marshal.Copy(pixels,0,data.Scan0,length);
    } finally { bitmap.UnlockBits(data); }
    return bitmap;
  }
  public static PaperSize ResolveFull72Paper(PrinterSettings settings, int neededHeightHundredths) {
    PaperSize p279 = null, p550 = null, p3276 = null;
    foreach(PaperSize candidate in settings.PaperSizes) {
      if(candidate.PaperName=="80(72) x 279mm") p279 = candidate;
      else if(candidate.PaperName=="80(72) x 550mm") p550 = candidate;
      else if(candidate.PaperName=="80(72) x 3276mm") p3276 = candidate;
    }
    if(neededHeightHundredths > 1085) {
      if(neededHeightHundredths <= 2150 && p550 != null) return p550;
      if(p3276 != null) return p3276;
      if(p550 != null) return p550;
    }
    return p279 ?? p550 ?? p3276;
  }
  public static void PrintPng(string printer, byte[] png) {
    using(var ms=new MemoryStream(png))
    using(var source=Image.FromStream(ms))
    using(var image=ToSharpMonochrome(source, 560))
    using(var doc=new PrintDocument()) {
      doc.PrinterSettings.PrinterName=printer;
      if(!doc.PrinterSettings.IsValid) throw new InvalidOperationException("Printer not available: "+printer);
      doc.PrintController=new StandardPrintController();
      const int paperWidth=283; // 72.0 mm (576 dots @ 203 DPI, HardMarginX=0)
      const int maxImageWidth=276; // 70.0 mm (560 dots @ 203 DPI -> exact 1:1 pixel ratio, symmetric left & right margins on 80mm roll!)
      int desiredHeight=Math.Max(1,(int)Math.Ceiling(image.Height*(maxImageWidth/(double)Math.Max(1,image.Width))));
      PaperSize paper=ResolveFull72Paper(doc.PrinterSettings, desiredHeight);
      if(paper==null) throw new InvalidOperationException("Citizen 80(72) form is unavailable");
      int maxImageHeight=Math.Max(1,paper.Height-4);
      int imageWidth=Math.Min(maxImageWidth,(int)Math.Floor(image.Width*(maxImageHeight/(double)image.Height)));
      imageWidth=Math.Max(1,imageWidth);
      int imageHeight=Math.Max(1,(int)Math.Ceiling(image.Height*(imageWidth/(double)image.Width)));
      doc.DefaultPageSettings.PaperSize=paper;
      doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
      doc.OriginAtMargins=false;
      // Citizen CT-D150 head sits ~1.5mm left of 80mm paper center -> shift right by 7 hundredths (1.8mm) so Left == Right margin on physical 80mm paper!
      int left=Math.Max(0,paperWidth-imageWidth);
      doc.PrintPage+=(sender,e)=>{
        e.Graphics.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
        e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.None;
        e.Graphics.DrawImage(image,left,0,imageWidth,imageHeight);
        e.HasMorePages=false;
      };
      doc.Print();
    }
  }
  public static byte[] RenderCitizenDriverBytes(string driverPrinter, byte[] png) {
    string tmpFile = Path.Combine(Path.GetTempPath(), "gl_cit_" + Guid.NewGuid().ToString("N") + ".prn");
    try {
      using(var ms=new MemoryStream(png))
      using(var source=Image.FromStream(ms))
      using(var image=ToSharpMonochrome(source, 560))
      using(var doc=new PrintDocument()) {
        doc.PrinterSettings.PrinterName=driverPrinter;
        if(!doc.PrinterSettings.IsValid) throw new InvalidOperationException("Citizen driver not available: "+driverPrinter);
        doc.PrinterSettings.PrintToFile=true;
        doc.PrinterSettings.PrintFileName=tmpFile;
        doc.PrintController=new StandardPrintController();
        const int paperWidth=283; // 72.0 mm (576 dots @ 203 DPI, HardMarginX=0)
        const int maxImageWidth=276; // 70.0 mm (560 dots -> symmetric margins on 80mm roll!)
        int desiredHeight=Math.Max(1,(int)Math.Ceiling(image.Height*(maxImageWidth/(double)Math.Max(1,image.Width))));
        PaperSize paper=ResolveFull72Paper(doc.PrinterSettings, desiredHeight);
        if(paper==null) throw new InvalidOperationException("Citizen 80(72) form is unavailable");
        int maxImageHeight=Math.Max(1,paper.Height-4);
        int imageWidth=Math.Min(maxImageWidth,(int)Math.Floor(image.Width*(maxImageHeight/(double)image.Height)));
        imageWidth=Math.Max(1,imageWidth);
        int imageHeight=Math.Max(1,(int)Math.Ceiling(image.Height*(imageWidth/(double)image.Width)));
        doc.DefaultPageSettings.PaperSize=paper;
        doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
        doc.OriginAtMargins=false;
        int left=Math.Max(0,paperWidth-imageWidth);
        doc.PrintPage+=(sender,e)=>{
          e.Graphics.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
          e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.None;
          e.Graphics.DrawImage(image,left,0,imageWidth,imageHeight);
          e.HasMorePages=false;
        };
        doc.Print();
      }
      if(!File.Exists(tmpFile)) throw new InvalidOperationException("Citizen driver did not emit PRN output");
      return File.ReadAllBytes(tmpFile);
    } finally {
      try { if(File.Exists(tmpFile)) File.Delete(tmpFile); } catch {}
    }
  }
}

public static class GoldleafLanPrinter {
  public static bool TestPort(string host, int port = 9100, int timeoutMs = 900) {
    if (!GoldleafHttpServer.IsPrivateLanIp(host) || port < 9100 || port > 9109) return false;
    TcpClient tcp = null;
    try {
      tcp = new TcpClient();
      IAsyncResult ar = tcp.BeginConnect(host.Trim(), port, null, null);
      if (!ar.AsyncWaitHandle.WaitOne(timeoutMs, false)) return false;
      tcp.EndConnect(ar);
      return tcp.Connected;
    } catch {
      return false;
    } finally {
      if (tcp != null) { try { tcp.Close(); } catch {} }
    }
  }

  public static string[] ScanSubnets(string[] prefixes, int port = 9100, int timeoutMs = 1000) {
    var found = new List<string>();
    if (prefixes == null || prefixes.Length == 0) return found.ToArray();
    var pending = new List<Tuple<string, TcpClient, IAsyncResult>>();
    try {
      foreach (string prefix in prefixes) {
        if (string.IsNullOrWhiteSpace(prefix)) continue;
        string clean = prefix.Trim().TrimEnd('.');
        for (int host = 1; host <= 254; host++) {
          string ip = clean + "." + host;
          try {
            var tcp = new TcpClient();
            IAsyncResult ar = tcp.BeginConnect(ip, port, null, null);
            pending.Add(Tuple.Create(ip, tcp, ar));
          } catch {}
        }
      }
      int waited = 0;
      const int step = 100;
      while (waited < timeoutMs) {
        Thread.Sleep(step);
        waited += step;
        bool anyOpen = false;
        for (int i = 0; i < pending.Count; i++) {
          if (!pending[i].Item3.IsCompleted) { anyOpen = true; break; }
        }
        if (!anyOpen) break;
      }
      foreach (var item in pending) {
        try {
          if (item.Item3.IsCompleted && item.Item2.Connected) {
            item.Item2.EndConnect(item.Item3);
            if (!found.Contains(item.Item1)) found.Add(item.Item1);
          }
        } catch {} finally {
          try { item.Item2.Close(); } catch {}
        }
      }
    } finally {
      foreach (var item in pending) {
        try { item.Item2.Close(); } catch {}
      }
    }
    return found.ToArray();
  }

  public static void SendRaw(string host, int port, byte[] data) {
    if (!GoldleafHttpServer.IsPrivateLanIp(host)) throw new UnauthorizedAccessException("Blocked non-LAN target IP: " + host);
    if (port < 9100 || port > 9109) throw new UnauthorizedAccessException("Blocked non-thermal print port: " + port);
    using (var tcp = new TcpClient()) {
      tcp.NoDelay = true;
      tcp.SendTimeout = 10000;
      tcp.ReceiveTimeout = 5000;
      IAsyncResult ar = tcp.BeginConnect(host.Trim(), port, null, null);
      if (!ar.AsyncWaitHandle.WaitOne(4000, false)) {
        throw new TimeoutException("LAN printer " + host + ":" + port + " did not respond within 4 seconds.");
      }
      tcp.EndConnect(ar);
      using (NetworkStream ns = tcp.GetStream()) {
        const int chunkSize = 8192;
        int offset = 0;
        while (offset < data.Length) {
          int count = Math.Min(chunkSize, data.Length - offset);
          ns.Write(data, offset, count);
          offset += count;
        }
        ns.Flush();
        Thread.Sleep(150);
      }
    }
  }

  public static byte[] BuildEscPosRaster(byte[] png, int widthMm = 80, bool isCitizenOffset = false) {
    // Exact 1:1 native 203-DPI bit-image (ESC * 33) — ZERO Windows GDI resampling distortion!
    // 560 dots (70.0mm) inside 576-dot head: Citizen offset shifts +16 dots right (cols 16..575) to match physical 80mm paper center; universal centers (+8 dots left/right)!
    int headDots = widthMm == 58 ? 384 : 576;
    int drawDots = widthMm == 58 ? 384 : 560;
    int leftPad = widthMm == 58 ? 0 : (isCitizenOffset ? (headDots - drawDots) : ((headDots - drawDots) / 2));

    using (var ms = new MemoryStream(png))
    using (var source = Image.FromStream(ms))
    using (var mono = GoldleafDriverPrinter.ToSharpMonochrome(source, drawDots)) {
      int totalH = mono.Height;
      Rectangle rect = new Rectangle(0, 0, mono.Width, totalH);
      BitmapData bdata = mono.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
      byte[] pixels;
      int stride = Math.Abs(bdata.Stride);
      try {
        pixels = new byte[stride * totalH];
        Marshal.Copy(bdata.Scan0, pixels, 0, pixels.Length);
      } finally {
        mono.UnlockBits(bdata);
      }

      // Trim leading & trailing blank white rows so printing starts right at the paper top edge (0 blank lead) and cuts cleanly right after the footer!
      int firstInkY = 0;
      while (firstInkY < totalH) {
        bool rowInk = false;
        int rOff = firstInkY * stride;
        for (int sx = 0; sx < drawDots; sx++) {
          if (pixels[rOff + sx * 3] < 128) { rowInk = true; break; }
        }
        if (rowInk) break;
        firstInkY++;
      }
      int lastInkY = totalH - 1;
      while (lastInkY > firstInkY) {
        bool rowInk = false;
        int rOff = lastInkY * stride;
        for (int sx = 0; sx < drawDots; sx++) {
          if (pixels[rOff + sx * 3] < 128) { rowInk = true; break; }
        }
        if (rowInk) break;
        lastInkY--;
      }
      if (firstInkY >= totalH) { firstInkY = 0; lastInkY = Math.Max(0, totalH - 1); }
      int printEndY = Math.Min(totalH, lastInkY + 1);
      int printH = Math.Max(1, printEndY - firstInkY);

      var outBuf = new MemoryStream((headDots * 3 + 16) * ((printH + 23) / 24) + 256);
      // Citizen driver init: ESC @, GS P 203 203 (203 DPI), ESC 3 24 (24-dot line feed), GS L 0 0, ESC a 0
      byte[] init = new byte[] {
        0x1B, 0x40,
        0x1D, 0x50, 0xCB, 0xCB,
        0x1B, 0x33, 0x18,
        0x1D, 0x4C, 0x00, 0x00,
        0x1B, 0x61, 0x00
      };
      outBuf.Write(init, 0, init.Length);

      byte nL = (byte)(headDots & 0xFF);
      byte nH = (byte)((headDots >> 8) & 0xFF);
      byte[] bandCmd = new byte[] { 0x1B, 0x2A, 0x21, nL, nH };
      byte[] bandBuf = new byte[headDots * 3];

      for (int y0 = firstInkY; y0 < printEndY; y0 += 24) {
        Array.Clear(bandBuf, 0, bandBuf.Length);
        bool anyInk = false;
        for (int sx = 0; sx < drawDots; sx++) {
          int dx = leftPad + sx;
          int colOff = dx * 3;
          for (int k = 0; k < 3; k++) {
            byte slice = 0;
            for (int bit = 0; bit < 8; bit++) {
              int y = y0 + k * 8 + bit;
              if (y < printEndY && pixels[y * stride + sx * 3] < 128) {
                slice |= (byte)(0x80 >> bit);
              }
            }
            if (slice != 0) {
              bandBuf[colOff + k] = slice;
              anyInk = true;
            }
          }
        }
        if (anyInk) {
          outBuf.Write(bandCmd, 0, bandCmd.Length);
          outBuf.Write(bandBuf, 0, bandBuf.Length);
        }
        int adv = Math.Min(24, printEndY - y0);
        outBuf.WriteByte(0x1B); outBuf.WriteByte(0x4A); outBuf.WriteByte((byte)adv);
      }

      // Restore default spacing, feed cleanly past cutter blade, auto-cut (GS V B 0), reset
      byte[] finish = new byte[] { 0x1B, 0x32, 0x1B, 0x4A, 0x58, 0x1D, 0x56, 0x42, 0x00, 0x1B, 0x40 };
      outBuf.Write(finish, 0, finish.Length);
      return outBuf.ToArray();
    }
  }

  public static void PrintPng(string host, int port, byte[] png, int widthMm = 80) {
    byte[] raw = BuildEscPosRaster(png, widthMm);
    SendRaw(host, port, raw);
  }

  public static void PrintTestSlip(string host, int port, string shopName, string label) {
    var ms = new MemoryStream();
    Action<byte[]> w = b => ms.Write(b, 0, b.Length);
    Action<string> s = txt => { byte[] b = Encoding.ASCII.GetBytes(txt); ms.Write(b, 0, b.Length); };
    string safeShop = string.IsNullOrWhiteSpace(shopName) ? "GOLDLEAF JEWELLERY ERP" : shopName.Trim();
    string safeLabel = string.IsNullOrWhiteSpace(label) ? ("LAN Printer " + host + ":" + port) : label.Trim();
    w(new byte[] { 0x1B, 0x40, 0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01 }); // init, center, bold ON
    s(safeShop + "\n");
    s("LAN PRINTER CONNECTED OK\n");
    w(new byte[] { 0x1B, 0x45, 0x00 }); // bold OFF
    s("----------------------------------------\n");
    w(new byte[] { 0x1B, 0x61, 0x00 }); // left
    s("Printer : " + safeLabel + "\n");
    s("Network : " + host + ":" + port + " (TCP RAW)\n");
    s("Format  : 80mm Option A (Locked)\n");
    s("Time    : " + DateTime.Now.ToString("dd-MMM-yyyy hh:mm:ss tt") + "\n");
    s("Status  : READY FOR DESKTOP + MOBILE\n");
    s("----------------------------------------\n");
    w(new byte[] { 0x1B, 0x64, 0x05, 0x1D, 0x56, 0x42, 0x00 }); // feed 5 & cut
    SendRaw(host, port, ms.ToArray());
  }
}
"@ -ReferencedAssemblies 'System.Drawing.dll','System.Windows.Forms.dll'
Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework,ReachFramework,System.Printing,System.Xaml
$xpsRefs=@(
  [System.Windows.Point].Assembly.Location,
  [System.Windows.Media.Imaging.BitmapImage].Assembly.Location,
  [System.Windows.Controls.Image].Assembly.Location,
  [System.Windows.Xps.XpsDocumentWriter].Assembly.Location,
  [System.Printing.PrintQueue].Assembly.Location,
  [System.Printing.PrintTicket].Assembly.Location,
  [System.Xaml.XamlReader].Assembly.Location
)
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Printing;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Markup;
using System.Windows.Media.Imaging;
using System.Windows.Xps;
public static class GoldleafExactReceiptPrinter {
  public static void PrintPng(string printer, byte[] png, int widthMm = 80) {
    const double dipPerMm=96.0/25.4;
    double rollWidthMm = widthMm == 58 ? 48.0 : 72.0;
    double imgWidthMm = widthMm == 58 ? 48.0 : 70.0; // Exact 1:1 70.0mm (560 dots) symmetrically centered inside 72mm head!
    double paperWidth=rollWidthMm*dipPerMm;
    double imageWidth=imgWidthMm*dipPerMm;
    BitmapImage bitmap=new BitmapImage();
    using(var stream=new MemoryStream(png)) {
      bitmap.BeginInit();
      bitmap.CacheOption=BitmapCacheOption.OnLoad;
      bitmap.StreamSource=stream;
      bitmap.EndInit();
      bitmap.Freeze();
    }
    double imageHeight=Math.Max(1,bitmap.PixelHeight*(imageWidth/bitmap.PixelWidth));
    double paperHeight=imageHeight+(2.0*dipPerMm);
    FixedPage page=new FixedPage { Width=paperWidth, Height=paperHeight };
    Image image=new Image { Source=bitmap, Width=imageWidth, Height=imageHeight, Stretch=System.Windows.Media.Stretch.Fill };
    FixedPage.SetLeft(image,(paperWidth-imageWidth)/2.0);
    FixedPage.SetTop(image,0);
    page.Children.Add(image);
    page.Measure(new Size(paperWidth,paperHeight));
    page.Arrange(new Rect(new Point(),new Size(paperWidth,paperHeight)));
    page.UpdateLayout();
    PageContent content=new PageContent();
    ((IAddChild)content).AddChild(page);
    FixedDocument document=new FixedDocument();
    document.DocumentPaginator.PageSize=new Size(paperWidth,paperHeight);
    document.Pages.Add(content);
    using(LocalPrintServer server=new LocalPrintServer())
    using(PrintQueue queue=server.GetPrintQueue(printer)) {
      PrintTicket ticket=queue.DefaultPrintTicket.Clone();
      ticket.PageMediaSize=new PageMediaSize(paperWidth,paperHeight);
      ticket.PageOrientation=PageOrientation.Portrait;
      XpsDocumentWriter writer=PrintQueue.CreateXpsDocumentWriter(queue);
      writer.Write(document.DocumentPaginator,ticket);
    }
  }
  public static void PrintLabelPng(string printer, byte[] png, double widthMm, double heightMm) {
    const double dipPerMm=96.0/25.4;
    double safeW = Math.Max(10.0, Math.Min(110.0, widthMm > 0 ? widthMm : 50.0));
    BitmapImage bitmap=new BitmapImage();
    using(var stream=new MemoryStream(png)) {
      bitmap.BeginInit();
      bitmap.CacheOption=BitmapCacheOption.OnLoad;
      bitmap.StreamSource=stream;
      bitmap.EndInit();
      bitmap.Freeze();
    }
    double paperWidth=safeW*dipPerMm;
    double calcH = heightMm > 0 ? (heightMm*dipPerMm) : Math.Max(1, bitmap.PixelHeight*(paperWidth/Math.Max(1, bitmap.PixelWidth)));
    double paperHeight=Math.Max(10.0*dipPerMm, calcH);
    FixedPage page=new FixedPage { Width=paperWidth, Height=paperHeight };
    Image image=new Image { Source=bitmap, Width=paperWidth, Height=paperHeight, Stretch=System.Windows.Media.Stretch.Fill };
    System.Windows.Media.RenderOptions.SetBitmapScalingMode(image, System.Windows.Media.BitmapScalingMode.NearestNeighbor);
    FixedPage.SetLeft(image,0);
    FixedPage.SetTop(image,0);
    page.Children.Add(image);
    page.Measure(new Size(paperWidth,paperHeight));
    page.Arrange(new Rect(new Point(),new Size(paperWidth,paperHeight)));
    page.UpdateLayout();
    PageContent content=new PageContent();
    ((IAddChild)content).AddChild(page);
    FixedDocument document=new FixedDocument();
    document.DocumentPaginator.PageSize=new Size(paperWidth,paperHeight);
    document.Pages.Add(content);
    using(LocalPrintServer server=new LocalPrintServer())
    using(PrintQueue queue=server.GetPrintQueue(printer)) {
      PrintTicket ticket=queue.DefaultPrintTicket.Clone();
      ticket.PageMediaSize=new PageMediaSize(paperWidth,paperHeight);
      ticket.PageOrientation=PageOrientation.Portrait;
      XpsDocumentWriter writer=PrintQueue.CreateXpsDocumentWriter(queue);
      writer.Write(document.DocumentPaginator,ticket);
    }
  }
}
"@ -ReferencedAssemblies $xpsRefs

$script:HelperVersion = '2.39.25'

# Direct Hardware Windows Fingerprint Sensor Bridge (winbio.dll — WinBioIdentify + Foreground Focus Pill)
# Windows Biometric Framework (WbioSrvc) only delivers fingerprint frames to the process that owns the foreground window.
# Showing a sleek compact Goldleaf Emerald-Gold TopMost pill grants our helper process immediate hardware focus so
# Synaptics WBDI verifies on the VERY FIRST finger touch with ZERO Google Password Manager or Windows Security popups!
if (-not ('GoldleafWinBio' -as [type])) {
  Add-Type -TypeDefinition @"
using System;
using System.Drawing;
using System.IO;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Threading;
using System.Windows.Forms;

[StructLayout(LayoutKind.Sequential, Pack = 4)]
public struct GL_WINBIO_IDENTITY {
  public uint Type;
  public uint SidSize;
  [MarshalAs(UnmanagedType.ByValArray, SizeConst = 68)]
  public byte[] SidData;
}

public static class GoldleafWinBio {
  const uint WINBIO_TYPE_FINGERPRINT = 0x00000008;
  const uint WINBIO_POOL_SYSTEM = 0x00000001;
  const uint WINBIO_FLAG_DEFAULT = 0x00000000;
  const uint WINBIO_ID_TYPE_SID = 3;
  const int WINBIO_E_CANCELED = unchecked((int)0x80098002);
  const int WINBIO_E_BAD_CAPTURE = unchecked((int)0x80098008);
  const int WINBIO_E_NO_MATCH = unchecked((int)0x80098005);

  [DllImport("winbio.dll")]
  static extern int WinBioOpenSession(uint Factor, uint PoolType, uint Flags, IntPtr UnitArray, UIntPtr UnitCount, IntPtr DatabaseId, out uint SessionHandle);
  [DllImport("winbio.dll")]
  static extern int WinBioCloseSession(uint SessionHandle);
  [DllImport("winbio.dll")]
  static extern int WinBioCancel(uint SessionHandle);
  [DllImport("winbio.dll")]
  static extern int WinBioEnumBiometricUnits(uint Factor, out IntPtr UnitSchemaArray, out UIntPtr UnitCount);
  [DllImport("winbio.dll")]
  static extern int WinBioEnumEnrollments(uint SessionHandle, uint UnitId, ref GL_WINBIO_IDENTITY Identity, out IntPtr SubFactorArray, out UIntPtr SubFactorCount);
  [DllImport("winbio.dll")]
  static extern int WinBioIdentify(uint SessionHandle, out uint UnitId, out GL_WINBIO_IDENTITY Identity, out byte SubFactor, out uint RejectDetail);
  [DllImport("winbio.dll")]
  static extern int WinBioVerify(uint SessionHandle, ref GL_WINBIO_IDENTITY Identity, byte SubFactor, out uint UnitId, [MarshalAs(UnmanagedType.U1)] out bool Match, out uint RejectDetail);
  [DllImport("winbio.dll")]
  static extern int WinBioFree(IntPtr Address);

  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

  private static readonly object _sync = new object();
  private static uint _activeSession = 0;
  private static Form _activeForm = null;
  private static volatile bool _cancelRequested = false;

  private static bool ForceFocus(IntPtr targetHwnd) {
    try {
      IntPtr fg = GetForegroundWindow();
      if (fg == targetHwnd) return true;
      uint fgPid;
      uint fgTid = (fg != IntPtr.Zero) ? GetWindowThreadProcessId(fg, out fgPid) : 0;
      uint myTid = GetCurrentThreadId();
      // Momentary Alt key tap bypasses Windows ForegroundLockTimeout from background helper processes
      keybd_event(0x12, 0x38, 0, UIntPtr.Zero);
      keybd_event(0x12, 0x38, 2, UIntPtr.Zero);
      bool attached = (fgTid != 0 && fgTid != myTid) && AttachThreadInput(fgTid, myTid, true);
      try {
        ShowWindow(targetHwnd, 5);
        BringWindowToTop(targetHwnd);
        SetForegroundWindow(targetHwnd);
      } finally {
        if (attached) AttachThreadInput(fgTid, myTid, false);
      }
      return GetForegroundWindow() == targetHwnd;
    } catch { return false; }
  }

  private static GL_WINBIO_IDENTITY GetCurrentUserIdentity() {
    byte[] rawSid = new byte[68];
    var userSid = WindowsIdentity.GetCurrent().User;
    userSid.GetBinaryForm(rawSid, 0);
    return new GL_WINBIO_IDENTITY { Type = WINBIO_ID_TYPE_SID, SidSize = (uint)userSid.BinaryLength, SidData = rawSid };
  }

  public static int GetEnrolledFingerCount() {
    try {
      IntPtr unitArr; UIntPtr unitCnt;
      if (WinBioEnumBiometricUnits(WINBIO_TYPE_FINGERPRINT, out unitArr, out unitCnt) != 0 || unitCnt.ToUInt64() == 0 || unitArr == IntPtr.Zero) {
        if (unitArr != IntPtr.Zero) WinBioFree(unitArr);
        return 0;
      }
      uint unitId = (uint)Marshal.ReadInt32(unitArr, 0);
      WinBioFree(unitArr);
      uint sess = 0;
      if (WinBioOpenSession(WINBIO_TYPE_FINGERPRINT, WINBIO_POOL_SYSTEM, WINBIO_FLAG_DEFAULT, IntPtr.Zero, UIntPtr.Zero, IntPtr.Zero, out sess) != 0 || sess == 0) {
        return 0;
      }
      try {
        var id = GetCurrentUserIdentity();
        IntPtr subArr; UIntPtr subCnt;
        if (WinBioEnumEnrollments(sess, unitId, ref id, out subArr, out subCnt) == 0) {
          int c = (int)subCnt.ToUInt64();
          if (subArr != IntPtr.Zero) WinBioFree(subArr);
          return c;
        }
        return 0;
      } finally {
        WinBioCloseSession(sess);
      }
    } catch {
      return 0;
    }
  }

  public static void CancelActive() {
    _cancelRequested = true;
    uint s;
    Form f;
    lock (_sync) { s = _activeSession; f = _activeForm; }
    if (s != 0) { try { WinBioCancel(s); } catch {} }
    if (f != null) {
      try {
        if (!f.IsDisposed && f.IsHandleCreated) f.BeginInvoke(new Action(() => { try { f.Close(); } catch {} }));
      } catch {}
    }
  }

  public static void StartVerifyAsync(TcpClient client, NetworkStream stream, string origin, string logDir) {
    CancelActive();
    var uiThread = new Thread(() => {
      bool verified = false;
      string result = "Canceled";
      string err = "";
      uint sess = 0;
      IntPtr prevFg = GetForegroundWindow();
      Form pill = null;
      Label statusLbl = null;
      bool fgAcquired = false;
      int responseSent = 0;
      Action<bool, string, string> sendImmediateResponse = (isVer, resStr, errStr) => {
        if (Interlocked.Exchange(ref responseSent, 1) != 0) return;
        string safeErr = (errStr ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ");
        string json = "{\"ok\":" + (isVer || resStr == "Canceled" || resStr == "NoMatch" ? "true" : "false")
          + ",\"verified\":" + (isVer ? "true" : "false")
          + ",\"result\":\"" + resStr + "\""
          + ",\"method\":\"winbio-direct-sensor\""
          + (safeErr.Length > 0 ? ",\"error\":\"" + safeErr + "\"" : "") + "}";
        try {
          byte[] bodyBytes = System.Text.Encoding.UTF8.GetBytes(json);
          string allowOrigin = string.IsNullOrWhiteSpace(origin) ? "https://gengadharan28-collab.github.io" : origin.Trim();
          string head = "HTTP/1.1 200 OK\r\n"
            + "Content-Type: application/json; charset=utf-8\r\n"
            + "Content-Length: " + bodyBytes.Length + "\r\n"
            + "Access-Control-Allow-Origin: " + allowOrigin + "\r\n"
            + "Vary: Origin\r\n"
            + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            + "Access-Control-Allow-Headers: Content-Type, Access-Control-Request-Private-Network\r\n"
            + "Access-Control-Allow-Private-Network: true\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n";
          byte[] headBytes = System.Text.Encoding.ASCII.GetBytes(head);
          stream.Write(headBytes, 0, headBytes.Length);
          stream.Write(bodyBytes, 0, bodyBytes.Length);
          stream.Flush();
        } catch {}
        try { client.Close(); } catch {}
      };
      try {
        _cancelRequested = false;

        // Pre-open WinBio session immediately in parallel with focus strip paint for instant sensor arm!
        uint preSess = 0;
        var preOpenDone = new ManualResetEventSlim(false);
        ThreadPool.QueueUserWorkItem(_ => {
          try {
            uint sTmp = 0;
            if (WinBioOpenSession(WINBIO_TYPE_FINGERPRINT, WINBIO_POOL_SYSTEM, WINBIO_FLAG_DEFAULT, IntPtr.Zero, UIntPtr.Zero, IntPtr.Zero, out sTmp) == 0 && sTmp != 0) {
              preSess = sTmp;
            }
          } catch {}
          preOpenDone.Set();
        });

        // WbioSrvc requires a real visible top-level foreground window (1x1 transparent windows fail WBF focus!)
        // Compact emerald-gold top-edge sensor strip grants guaranteed Synaptics hardware focus with ZERO popups!
        pill = new Form();
        pill.FormBorderStyle = FormBorderStyle.None;
        pill.StartPosition = FormStartPosition.Manual;
        pill.ShowInTaskbar = false;
        pill.TopMost = true;
        pill.BackColor = Color.FromArgb(15, 53, 36);
        pill.Size = new Size(310, 44);
        var wa = Screen.PrimaryScreen.WorkingArea;
        pill.Location = new Point(wa.Left + (wa.Width - pill.Width) / 2, wa.Top + 10);
        pill.Paint += (s, pe) => {
          using (var pen = new Pen(Color.FromArgb(212, 175, 55), 2f)) {
            pe.Graphics.DrawRectangle(pen, 1, 1, pill.Width - 3, pill.Height - 3);
          }
        };

        statusLbl = new Label();
        statusLbl.Text = "Touch Fingerprint Sensor to Unlock";
        statusLbl.ForeColor = Color.FromArgb(253, 242, 208);
        statusLbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
        statusLbl.AutoSize = false;
        statusLbl.TextAlign = ContentAlignment.MiddleLeft;
        statusLbl.Bounds = new Rectangle(12, 7, 232, 30);
        pill.Controls.Add(statusLbl);

        var pinBtn = new Button();
        pinBtn.Text = "PIN";
        pinBtn.FlatStyle = FlatStyle.Flat;
        pinBtn.FlatAppearance.BorderColor = Color.FromArgb(212, 175, 55);
        pinBtn.BackColor = Color.FromArgb(24, 77, 53);
        pinBtn.ForeColor = Color.White;
        pinBtn.Font = new Font("Segoe UI", 8.5f, FontStyle.Bold);
        pinBtn.Bounds = new Rectangle(248, 8, 52, 28);
        pinBtn.Click += (s, e) => { CancelActive(); };
        pill.Controls.Add(pinBtn);

        pill.KeyPreview = true;
        pill.KeyDown += (s, ke) => { if (ke.KeyCode == Keys.Escape) CancelActive(); };
        pill.FormClosed += (s, ce) => {
          _cancelRequested = true;
          uint curS;
          lock (_sync) { curS = _activeSession; }
          if (curS != 0) { try { WinBioCancel(curS); } catch {} }
        };

        lock (_sync) { _activeForm = pill; }

        pill.Shown += (s, se) => {
          fgAcquired = ForceFocus(pill.Handle);
          pill.Activate();
          var worker = new Thread(() => {
            System.Threading.Timer timeoutTimer = null;
            try {
              var expectedId = GetCurrentUserIdentity();
              preOpenDone.Wait(1500);
              if (preSess != 0) {
                sess = preSess;
                lock (_sync) { _activeSession = sess; }
                uint capPre = sess;
                timeoutTimer = new System.Threading.Timer(_ => {
                  try { WinBioCancel(capPre); } catch {}
                }, null, 45000, Timeout.Infinite);
              }
              for (int attempt = 0; attempt < 6 && !_cancelRequested; attempt++) {
                // Only re-assert foreground focus on retries (attempt 0 already focused in pill.Shown — saves 80ms!)
                if (attempt > 0) {
                  try {
                    pill.Invoke(new Action(() => {
                      if (!pill.IsDisposed) { fgAcquired = ForceFocus(pill.Handle); pill.Activate(); }
                    }));
                  } catch {}
                }

                if (sess == 0) {
                  int hrOpen = WinBioOpenSession(WINBIO_TYPE_FINGERPRINT, WINBIO_POOL_SYSTEM, WINBIO_FLAG_DEFAULT, IntPtr.Zero, UIntPtr.Zero, IntPtr.Zero, out sess);
                  if (hrOpen != 0 || sess == 0) {
                    result = "SensorUnavailable";
                    err = string.Format("WinBioOpenSession failed 0x{0:X8}", hrOpen);
                    break;
                  }
                  lock (_sync) { _activeSession = sess; }
                  uint capturedSess = sess;
                  if (timeoutTimer != null) { try { timeoutTimer.Dispose(); } catch {} }
                  timeoutTimer = new System.Threading.Timer(_ => {
                    try { WinBioCancel(capturedSess); } catch {}
                  }, null, 45000, Timeout.Infinite);
                }

                uint unitId = 0;
                GL_WINBIO_IDENTITY foundId = new GL_WINBIO_IDENTITY { SidData = new byte[68] };
                byte subFactor = 0;
                uint rejectDetail = 0;
                int hr = WinBioIdentify(sess, out unitId, out foundId, out subFactor, out rejectDetail);
                if (hr == 0 && foundId.Type == WINBIO_ID_TYPE_SID && foundId.SidSize == expectedId.SidSize && foundId.SidData != null) {
                  bool sidOk = true;
                  for (int i = 0; i < (int)expectedId.SidSize && i < 68; i++) {
                    if (foundId.SidData[i] != expectedId.SidData[i]) { sidOk = false; break; }
                  }
                  if (sidOk) {
                    verified = true;
                    result = "Verified";
                    err = string.Format("unit={0} sub=0x{1:X2} fg={2}", unitId, subFactor, fgAcquired);
                    // TURBO UNLOCK: Send HTTP 200 IMMEDIATELY before WinBioCloseSession/UI teardown (~0ms post-touch latency!)
                    sendImmediateResponse(true, result, err);
                    if (prevFg != IntPtr.Zero) { try { SetForegroundWindow(prevFg); } catch {} }
                    break;
                  }
                  result = "NoMatch";
                  err = "DifferentUserSID";
                  try { pill.BeginInvoke(new Action(() => { if (!pill.IsDisposed) statusLbl.Text = "Not matched - touch again..."; })); } catch {}
                  continue;
                }
                if (_cancelRequested || hr == WINBIO_E_CANCELED) {
                  result = "Canceled";
                  break;
                }
                if (hr == WINBIO_E_BAD_CAPTURE || hr == WINBIO_E_NO_MATCH || hr == unchecked((int)0x80098004)) {
                  result = "NoMatch";
                  err = string.Format("hr=0x{0:X8} reject={1} fg={2}", hr, rejectDetail, fgAcquired);
                  try { pill.BeginInvoke(new Action(() => { if (!pill.IsDisposed) statusLbl.Text = "Place finger firmly again..."; })); } catch {}
                  if (hr == unchecked((int)0x80098004)) {
                    lock (_sync) { if (_activeSession == sess) _activeSession = 0; }
                    try { WinBioCloseSession(sess); } catch {}
                    sess = 0;
                    Thread.Sleep(40);
                  }
                  continue;
                }
                result = "Error";
                err = string.Format("WinBioIdentify hr=0x{0:X8} reject={1} fg={2}", hr, rejectDetail, fgAcquired);
                break;
              }
            } catch (Exception ex) {
              result = "Error";
              err = ex.Message ?? "Exception";
            } finally {
              sendImmediateResponse(verified, result, err);
              if (timeoutTimer != null) { try { timeoutTimer.Dispose(); } catch {} }
              lock (_sync) { if (_activeSession == sess) _activeSession = 0; }
              if (sess != 0) { try { WinBioCloseSession(sess); } catch {} }
              try {
                if (!pill.IsDisposed && pill.IsHandleCreated) pill.BeginInvoke(new Action(() => { try { pill.Close(); } catch {} }));
              } catch {}
            }
          });
          worker.IsBackground = true;
          worker.Start();
        };

        Application.Run(pill);
      } catch (Exception ex) {
        result = "Error";
        err = ex.Message ?? "UIException";
      } finally {
        lock (_sync) { if (_activeForm == pill) _activeForm = null; }
        if (pill != null) { try { pill.Dispose(); } catch {} }
        if (prevFg != IntPtr.Zero) { try { SetForegroundWindow(prevFg); } catch {} }
        try {
          if (!string.IsNullOrEmpty(logDir) && Directory.Exists(logDir)) {
            string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " | method=winbio-direct-sensor | result=" + result + " | verified=" + verified + " | err=" + err;
            File.WriteAllText(Path.Combine(logDir, "last-bio.log"), line);
          }
        } catch {}
        sendImmediateResponse(verified, result, err);
      }
    });
    uiThread.SetApartmentState(ApartmentState.STA);
    uiThread.IsBackground = true;
    uiThread.Start();
  }
}
"@ -ReferencedAssemblies @('System.Drawing','System.Windows.Forms')
}

$script:WinBioReady = ([GoldleafWinBio]::GetEnrolledFingerCount() -gt 0)
function Get-WindowsBiometricStatus {
  try {
    $cnt = [GoldleafWinBio]::GetEnrolledFingerCount()
    $script:WinBioReady = ($cnt -gt 0)
    return @{ ok=$true; available=($cnt -gt 0); enrolledFingers=$cnt; status=$(if($cnt -gt 0){'Available'}else{'NotEnrolled'}); method='winbio-direct-sensor' }
  } catch {
    return @{ ok=$true; available=$false; enrolledFingers=0; status='Error'; error=$_.Exception.Message; method='winbio-direct-sensor' }
  }
}
$script:CurrentOrigin = ''
$script:PrintTimestamps = [Collections.Generic.List[DateTime]]::new()

function Test-PrintRateLimit {
  $cutoff = [DateTime]::UtcNow.AddMinutes(-1)
  for ($i = $script:PrintTimestamps.Count - 1; $i -ge 0; $i--) {
    if ($script:PrintTimestamps[$i] -lt $cutoff) { $script:PrintTimestamps.RemoveAt($i) }
  }
  if ($script:PrintTimestamps.Count -ge 45) { return $false }
  $script:PrintTimestamps.Add([DateTime]::UtcNow)
  return $true
}

function Send-Response {
  param($Stream,[int]$Status=200,[string]$Body='{"ok":true}',[string]$Type='application/json')
  [GoldleafHttpServer]::WriteResponse($Stream,$Status,$Body,$Type,$script:CurrentOrigin)
}

function Test-CitizenForm([string]$Printer) {
  $doc=New-Object Drawing.Printing.PrintDocument
  try{
    $doc.PrinterSettings.PrinterName=$Printer
    if(-not $doc.PrinterSettings.IsValid){return $false}
    $paper=$doc.PrinterSettings.PaperSizes | Where-Object {$_.PaperName -eq '80(72) x 279mm'} | Select-Object -First 1
    return [bool]$paper
  }catch{return $false}finally{$doc.Dispose()}
}

function Get-ConnectionType([string]$PortName) {
  if ([string]::IsNullOrWhiteSpace($PortName)) { return 'Local' }
  if ($PortName -match '^USB') { return 'USB' }
  if ($PortName -match '^\d{1,3}(\.\d{1,3}){3}(:\d+)?$') { return 'LAN / Ethernet' }
  if ($PortName -match '^(IP_|WSD|TCP|\\\\|HTTP|CNBJNP|LPR)') { return 'Wi-Fi / LAN' }
  if ($PortName -match '^(BTH|COM|BLUETOOTH)') { return 'Bluetooth' }
  if ($PortName -match '^(PORTPROMPT|FILE|NUL|SHRFAX|PDF|AD_Port)') { return 'Virtual' }
  return 'Local'
}

function Get-LocalLanPrefixes {
  $prefixes = [Collections.Generic.List[string]]::new()
  try {
    $ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
      $_.IPAddress -and
      $_.IPAddress -notlike '127.*' -and
      $_.IPAddress -notlike '169.254.*' -and
      $_.PrefixOrigin -ne 'WellKnown' -and
      $_.InterfaceAlias -notmatch 'vEthernet|WSL|Loopback|VirtualBox|VMware|Tailscale|ZeroTier'
    })
    foreach ($addr in $ips) {
      if ($addr.IPAddress -match '^(\d+\.\d+\.\d+)\.\d+$') {
        $pref = $Matches[1]
        if (-not $prefixes.Contains($pref)) { $prefixes.Add($pref) }
      }
    }
  } catch {}
  return @($prefixes)
}

function Get-LanPrinterIdentity([string]$Ip, [int]$Port = 9100) {
  $mac = ''
  try {
    $nb = Get-NetNeighbor -AddressFamily IPv4 -IPAddress $Ip -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($nb -and $nb.LinkLayerAddress) { $mac = ([string]$nb.LinkLayerAddress).Replace('-', ':').ToUpper() }
  } catch {}
  $brand = ''
  if ($mac -match '^00:0D:AC') { $brand = 'CITIZEN' }
  elseif ($mac -match '^(00:00:48|00:26:AB|38:1A:52|64:EB:8C|A4:D7:3C|D8:49:2F)') { $brand = 'EPSON' }
  elseif ($mac -match '^(00:11:62)') { $brand = 'STAR' }
  if (-not $brand) {
    try {
      $req = [Net.HttpWebRequest]::Create("http://$Ip/")
      $req.Timeout = 500
      $req.ReadWriteTimeout = 500
      $resp = $req.GetResponse()
      $sr = New-Object IO.StreamReader($resp.GetResponseStream())
      $html = $sr.ReadToEnd()
      $sr.Close(); $resp.Close()
      if ($html -match 'CITIZEN') { $brand = 'CITIZEN' }
      elseif ($html -match 'EPSON') { $brand = 'EPSON' }
      elseif ($html -match 'STAR\s+MICRONICS|StarPRNT') { $brand = 'STAR' }
      elseif ($html -match 'TVS') { $brand = 'TVS' }
      elseif ($html -match 'RUGTEK|POSIFLEX|RONGTA|XPRINTER') { $brand = $Matches[0].ToUpper() }
    } catch {}
  }
  $labelPrefix = if ($brand) { "$brand LAN" } else { 'LAN Thermal' }
  $suffix = if ($Port -ne 9100) { "${Ip}:${Port}" } else { $Ip }
  return @{
    name = "$labelPrefix ($suffix)"
    brand = $(if ($brand) { $brand } else { 'Thermal' })
    lanIp = $Ip
    lanPort = $Port
    mac = $mac
    port = "${Ip}:${Port}"
    connectionType = 'LAN / Ethernet'
    online = $true
    jobCount = 0
    default = $false
  }
}

$script:LanCache = @()
$script:LanCacheAt = [DateTime]::MinValue
function Discover-LanPrinters([switch]$Fresh) {
  if (-not $Fresh -and (([DateTime]::UtcNow - $script:LanCacheAt).TotalSeconds -lt 25)) {
    return @($script:LanCache)
  }
  $results = @()
  try {
    $prefixes = @(Get-LocalLanPrefixes)
    if ($prefixes.Count -gt 0) {
      $openIps = @([GoldleafLanPrinter]::ScanSubnets([string[]]$prefixes, 9100, 1000))
      foreach ($ip in $openIps) {
        $results += (Get-LanPrinterIdentity $ip 9100)
      }
    }
  } catch {}
  $script:LanCache = $results
  $script:LanCacheAt = [DateTime]::UtcNow
  return @($results)
}

function Parse-LanSpec([string]$PrinterName, $Payload = $null) {
  if ($Payload -and $Payload.lanIp -and ([string]$Payload.lanIp).Trim() -match '^(\d{1,3}(?:\.\d{1,3}){3})$') {
    $pPort = if ($Payload.lanPort -and [int]$Payload.lanPort -gt 0) { [int]$Payload.lanPort } else { 9100 }
    return @{ isLan=$true; ip=$Matches[1]; port=$pPort }
  }
  if ($PrinterName -and $PrinterName -match '(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?') {
    $ip = $Matches[1]
    $pPort = if ($Matches[2]) { [int]$Matches[2] } else { 9100 }
    return @{ isLan=$true; ip=$ip; port=$pPort }
  }
  return @{ isLan=$false; ip=''; port=9100 }
}

function Test-UsbPortPhysicallyPresent([string]$PortName) {
  if ([string]::IsNullOrWhiteSpace($PortName) -or ($PortName -notmatch '^USB\d+')) { return $true }
  try {
    $usbDevs = @(Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object {
      $_.DeviceID -like "USBPRINT\*&$PortName" -and $_.Status -eq 'OK'
    })
    return ($usbDevs.Count -gt 0)
  } catch { return $true }
}

function Resolve-DefaultThermalPrinter {
  try {
    $all = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction SilentlyContinue)
    $thermalRx = 'CITIZEN|CT-D150|EPSON|TM-T|TVS|RP-?3|RUGTEK|POSIFLEX|STAR|RONGTA|XPRINTER|EVERYCOM|SEZNIK|80MM|58MM|THERMAL|RECEIPT|POS'
    $onlineThermal = $all | Where-Object {
      $_.Name -match $thermalRx -and (-not $_.WorkOffline) -and ($_.PrinterStatus -ne 7) -and (([int]$_.PrinterState -band 128) -eq 0)
    } | Select-Object -First 1
    if ($onlineThermal) { return [string]$onlineThermal.Name }
    $def = $all | Where-Object { $_.Default -and $_.PortName -notmatch '^(PORTPROMPT|FILE|NUL|SHRFAX|PDF|AD_Port)' } | Select-Object -First 1
    if ($def) { return [string]$def.Name }
    $anyThermal = $all | Where-Object { $_.Name -match $thermalRx } | Select-Object -First 1
    if ($anyThermal) { return [string]$anyThermal.Name }
  } catch {}
  return ''
}

$script:HealthCache = @{}
function Get-PrinterHealth([string]$Printer, [switch]$Fresh, [string]$ChannelHint = '') {
  try {
    if ([string]::IsNullOrWhiteSpace($Printer)) {
      $Printer = Resolve-DefaultThermalPrinter
      if ([string]::IsNullOrWhiteSpace($Printer)) {
        $lanAuto = @(Discover-LanPrinters -Fresh:$Fresh)
        if ($lanAuto.Count -gt 0) { $Printer = [string]$lanAuto[0].name }
      }
      if ([string]::IsNullOrWhiteSpace($Printer)) {
        return @{ found=$false; isLan=$false; online=$false; offline=$true; status='NoPrinter'; port=''; connectionType='None'; jobCount=0; warning='No thermal printer configured or connected on this PC.' }
      }
    }
    $preferUsbOnly = ($ChannelHint -eq 'usb')
    $cacheKey = ([string]$Printer) + '|' + $ChannelHint
    if (-not $Fresh -and $script:HealthCache.ContainsKey($cacheKey)) {
      $entry = $script:HealthCache[$cacheKey]
      if (([DateTime]::UtcNow - $entry.at).TotalSeconds -lt 5) { return $entry.val }
    }

    # 1. Direct LAN IP target (e.g. "CITIZEN LAN (192.168.29.147)" or "192.168.29.147:9100")
    $lan = Parse-LanSpec $Printer $null
    if ($lan.isLan) {
      $reachable = [GoldleafLanPrinter]::TestPort($lan.ip, $lan.port, 900)
      $resolvedIp = $lan.ip
      $resolvedPort = $lan.port
      if (-not $reachable -and $Printer -match 'CITIZEN') {
        # Auto-rediscover Citizen printer if router DHCP assigned a new LAN IP
        $lanList = @(Discover-LanPrinters -Fresh:$Fresh)
        $cit = $lanList | Where-Object { $_.brand -eq 'CITIZEN' } | Select-Object -First 1
        if ($cit) {
          $reachable = $true
          $resolvedIp = $cit.lanIp
          $resolvedPort = $cit.lanPort
        }
      }
      $warn = if (-not $reachable) { "LAN printer '$Printer' ($($lan.ip):$($lan.port)) is unreachable on this network." } else { '' }
      $res = @{
        found=$true; isLan=$true; lanIp=$resolvedIp; lanPort=$resolvedPort;
        online=$reachable; offline=(-not $reachable);
        status=$(if($reachable){'Ready'}else{'Unreachable'});
        port="${resolvedIp}:${resolvedPort}"; connectionType='LAN / Ethernet';
        jobCount=0; warning=$warn
      }
      $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
      return $res
    }

    # 1b. Bluetooth SPP COM Port target (e.g. "LD0801 (BT COM5)" or "COM5")
    if ($Printer -match '\(BT\s+(COM\d{1,3})\)' -or $Printer -match '^(COM\d{1,3})$' -or $ChannelHint -eq 'bluetooth') {
      $targetCom = if ($Matches[1]) { $Matches[1].ToUpperInvariant() } else { '' }
      $btList = @(Discover-BluetoothComPrinters)
      $btMatch = $null
      if ($targetCom) {
        $btMatch = $btList | Where-Object { $_.port -eq $targetCom } | Select-Object -First 1
      } else {
        $btMatch = $btList | Where-Object { $_.name -eq $Printer -or $_.name -like "*$Printer*" } | Select-Object -First 1
      }
      if ($btMatch) {
        $isOn = [bool]$btMatch.online
        $res = @{
          found=$true; isLan=$false; isBtCom=$true;
          online=$isOn; offline=(-not $isOn);
          status=$(if($isOn){'Ready'}else{'Offline'});
          port=$btMatch.port; connectionType='Bluetooth';
          jobCount=0; warning=$(if($isOn){''}else{"Bluetooth printer '$Printer' ($($btMatch.port)) is offline."})
        }
        $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
        return $res
      }
    }

    # 2. Windows Installed Printer (USB / Wi-Fi / TCP-IP Port / Bluetooth)
    $p = Get-CimInstance -ClassName Win32_Printer -Filter ("Name='" + ($Printer -replace "'","''") + "'") -ErrorAction SilentlyContinue
    if (-not $p) {
      # If printer not installed in Windows (or USB removed), check if matching Citizen LAN printer is online (unless USB-only)!
      if (-not $preferUsbOnly -and $Printer -match 'CITIZEN|CT-D150|LAN') {
        $lanList = @(Discover-LanPrinters -Fresh:$Fresh)
        $cit = $lanList | Where-Object { $_.brand -eq 'CITIZEN' } | Select-Object -First 1
        if ($cit) {
          $res = @{
            found=$true; isLan=$true; lanIp=$cit.lanIp; lanPort=$cit.lanPort;
            online=$true; offline=$false; status='Ready';
            port=$cit.port; connectionType='LAN / Ethernet (Auto)';
            jobCount=0; warning=''
          }
          $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
          return $res
        }
      }
      $res = @{ found=$false; isLan=$false; online=$false; offline=$true; status='NotInstalled'; port=''; connectionType='None'; jobCount=0; warning="Printer '$Printer' is not installed on this PC." }
      $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
      return $res
    }

    $port = [string]$p.PortName
    $connType = Get-ConnectionType $port
    $stateInt = [int]$p.PrinterState
    $isOff = [bool]$p.WorkOffline -or ($p.PrinterStatus -eq 7) -or (($stateInt -band 128) -ne 0) -or ($p.DetectedErrorState -in @(4,5,6,7,8,9,10,11))
    if (-not $isOff -and $connType -eq 'USB') {
      if (-not (Test-UsbPortPhysicallyPresent $port)) { $isOff = $true }
    }

    # If USB Citizen is offline/unplugged, transparently check if Citizen is connected on LAN (unless USB-only was explicitly requested)!
    if (-not $preferUsbOnly -and $isOff -and $Printer -match 'CITIZEN|CT-D150') {
      $lanList = @(Discover-LanPrinters -Fresh:$Fresh)
      $cit = $lanList | Where-Object { $_.brand -eq 'CITIZEN' } | Select-Object -First 1
      if ($cit) {
        $res = @{
          found=$true; isLan=$true; lanIp=$cit.lanIp; lanPort=$cit.lanPort;
          online=$true; offline=$false; status='Ready';
          port=$cit.port; connectionType='LAN / Ethernet (Auto)';
          jobCount=0; warning=''
        }
        $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
        return $res
      }
    }

    $jobs = 0
    try { $jobs = @(Get-PrintJob -PrinterName $Printer -ErrorAction SilentlyContinue).Count } catch {}
    $warn = ''
    if ($isOff) {
      $warn = "Printer '$Printer' ($connType · $port) is OFFLINE on this PC ($jobs job(s) queued)."
    }
    $res = @{ found=$true; isLan=$false; online=(-not $isOff); offline=$isOff; status=([string]$p.PrinterStatus); port=$port; connectionType=$connType; jobCount=$jobs; warning=$warn }
    $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
    return $res
  } catch {
    return @{ found=$false; isLan=$false; online=$false; offline=$true; status='Unknown'; port=''; connectionType='Unknown'; jobCount=0; warning='' }
  }
}

function Discover-BluetoothComPrinters {
  $out = @()
  try {
    $btMap = @{}
    foreach ($bd in @(Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue)) {
      if ($bd.InstanceId -match 'DEV_([0-9A-F]{12})') {
        $mac = $Matches[1].ToUpperInvariant()
        if ($bd.FriendlyName -and -not $btMap.ContainsKey($mac)) {
          $btMap[$mac] = [string]$bd.FriendlyName
        }
      }
    }
    foreach ($sp in @(Get-PnpDevice -Class Ports -ErrorAction SilentlyContinue)) {
      if ($sp.FriendlyName -notmatch 'Bluetooth.*\(COM(\d+)\)') { continue }
      $comName = 'COM' + $Matches[1]
      $devName = ''
      if ($sp.InstanceId -match '&([0-9A-F]{12})_') {
        $mac = $Matches[1].ToUpperInvariant()
        if ($mac -ne '000000000000' -and $btMap.ContainsKey($mac)) { $devName = $btMap[$mac] }
      }
      # Skip incoming-only COM ports (000000000000) when no paired MAC matches
      if (-not $devName -and $sp.InstanceId -match '&000000000000_') { continue }
      # Skip obvious audio headsets & phones; include ALL Bluetooth printers & paired outgoing SPP devices
      if ($devName -match 'Buds|Bullets|Headset|Audio|Probass|AirPods|Neckband|Watch|Reno|Xiaomi|Redmi|iPhone|Samsung|OnePlus|Vivo|Oppo|Realme') { continue }
      if (-not $devName) { $devName = 'Bluetooth Printer' }
      $out += @{
        name = "$devName (BT $comName)";
        port = $comName;
        connectionType = 'Bluetooth';
        online = ($sp.Status -eq 'OK');
        jobCount = 0;
        default = $false;
        isLan = $false;
        isBtCom = $true;
        btComPort = $comName
      }
    }
  } catch {}
  return @($out)
}

function Send-BluetoothComRaw([string]$ComPort, [string]$RawBase64) {
  if ($ComPort -notmatch '^COM\d{1,3}$') { throw "Invalid Bluetooth COM port: $ComPort" }
  $bytes = [Convert]::FromBase64String($RawBase64)
  if (-not $bytes -or $bytes.Length -eq 0 -or $bytes.Length -gt 2097152) { throw 'Invalid Bluetooth print payload size' }
  for ($attempt = 1; $attempt -le 2; $attempt++) {
    $sp = New-Object System.IO.Ports.SerialPort($ComPort, 115200, [System.IO.Ports.Parity]::None, 8, [System.IO.Ports.StopBits]::One)
    $sp.WriteTimeout = 8000
    $sp.ReadTimeout = 2000
    try {
      $sp.Open()
      $chunk = 512
      for ($off = 0; $off -lt $bytes.Length; $off += $chunk) {
        $len = [Math]::Min($chunk, $bytes.Length - $off)
        $sp.Write($bytes, $off, $len)
        Start-Sleep -Milliseconds 10
      }
      Start-Sleep -Milliseconds 180
      return @{ ok=$true; port=$ComPort; sentBytes=$bytes.Length; mode='Bluetooth SPP COM' }
    } catch {
      if ($attempt -ge 2) { throw }
      Start-Sleep -Milliseconds 450
    } finally {
      try { if ($sp.IsOpen) { $sp.Close() } } catch {}
      try { $sp.Dispose() } catch {}
    }
  }
}

$script:AllDetailsCache = $null
$script:AllDetailsAt = [DateTime]::MinValue
function Get-AllPrinterDetails([switch]$Fresh, [switch]$IncludeLan) {
  if (-not $Fresh -and $script:AllDetailsCache -ne $null -and (([DateTime]::UtcNow - $script:AllDetailsAt).TotalSeconds -lt 8)) {
    return @($script:AllDetailsCache)
  }
  $list = @()
  try {
    $all = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction SilentlyContinue)
    foreach ($p in $all) {
      $port = [string]$p.PortName
      $connType = Get-ConnectionType $port
      $stateInt = [int]$p.PrinterState
      $isOff = [bool]$p.WorkOffline -or ($p.PrinterStatus -eq 7) -or (($stateInt -band 128) -ne 0) -or ($p.DetectedErrorState -in @(4,5,6,7,8,9,10,11))
      if (-not $isOff -and $connType -eq 'USB' -and (-not (Test-UsbPortPhysicallyPresent $port))) { $isOff = $true }
      $jobs = 0
      try { $jobs = @(Get-PrintJob -PrinterName $p.Name -ErrorAction SilentlyContinue).Count } catch {}
      $list += @{ name=[string]$p.Name; port=$port; connectionType=$connType; online=(-not $isOff); jobCount=$jobs; default=[bool]$p.Default; isLan=$false }
    }
  } catch {}
  if ($IncludeLan) {
    $lanList = @(Discover-LanPrinters -Fresh:$Fresh)
    foreach ($lp in $lanList) {
      $list += @{
        name=$lp.name; port=$lp.port; connectionType=$lp.connectionType;
        online=$true; jobCount=0; default=$false; isLan=$true;
        lanIp=$lp.lanIp; lanPort=$lp.lanPort; mac=$lp.mac; brand=$lp.brand
      }
    }
    $btList = @(Discover-BluetoothComPrinters)
    foreach ($bp in $btList) {
      $list += $bp
    }
  }
  $script:AllDetailsCache = $list
  $script:AllDetailsAt = [DateTime]::UtcNow
  return @($list)
}

$script:LastPrintHash = ''
$script:LastPrintAt = [DateTime]::MinValue
function Print-Receipt($Payload){
  $printer=[string]$Payload.printer
  $channelHint=[string]$Payload.channel
  if([string]::IsNullOrWhiteSpace($printer)){ $printer = Resolve-DefaultThermalPrinter }
  if([string]::IsNullOrWhiteSpace($printer) -and $channelHint -ne 'usb'){
    $lanAuto = @(Discover-LanPrinters)
    if($lanAuto.Count -gt 0){ $printer = [string]$lanAuto[0].name }
  }
  if([string]::IsNullOrWhiteSpace($printer)){ throw 'No thermal printer selected or installed on this PC. Open Settings -> Printer to select your USB / LAN / Bluetooth printer.' }
  $driverProfile=[string]$Payload.driverProfile
  $forceReprint=[bool]$Payload.forceReprint
  $requireOnline=[bool]$Payload.requireOnline
  $widthMm=if($Payload.widthMm -and ([int]$Payload.widthMm -eq 58)){58}else{80}
  $lanSpec = Parse-LanSpec $printer $Payload
  $preHealth = Get-PrinterHealth $printer -Fresh -ChannelHint $channelHint
  if ($requireOnline -and (-not $preHealth.online)) {
    return @{ok=$false;offline=$true;printer=$printer;connectionType=$preHealth.connectionType;jobCount=$preHealth.jobCount;error=$preHealth.warning}
  }
  $encoded=[string]$Payload.imageDataUrl;if($encoded -notmatch '^data:image/png;base64,'){throw 'Invalid receipt image'}
  $raw=[Convert]::FromBase64String(($encoded-replace'^data:image/png;base64,',''))
  # Cyber Shield: Enforce strict PNG magic signature & 12MB cap (blocks arbitrary raw byte injection)
  if($raw.Length -lt 32 -or $raw.Length -gt 12582912 -or $raw[0]-ne 0x89 -or $raw[1]-ne 0x50 -or $raw[2]-ne 0x4E -or $raw[3]-ne 0x47){
    throw 'Blocked invalid receipt payload (strict PNG validation failed)'
  }
  if(-not (Test-PrintRateLimit)){ throw 'Print rate limit reached (45 jobs/min cyber protection). Wait a few seconds.' }
  $sha=[System.Security.Cryptography.SHA256]::Create()
  $hash=[BitConverter]::ToString($sha.ComputeHash($raw))
  $sha.Dispose()
  if(-not $forceReprint -and $hash -eq $script:LastPrintHash -and (([DateTime]::UtcNow - $script:LastPrintAt).TotalSeconds -lt 10)){
    return @{ok=$true;printer=$printer;duplicateSkipped=$true;mode='Duplicate guard'}
  }
  $script:LastPrintHash = $hash
  $script:LastPrintAt = [DateTime]::UtcNow

  # Route 1: Direct LAN / Wi-Fi TCP/9100 Printing (Exact Label Raw Protocol OR Citizen Driver OR Native ESC * 33!)
  $isLabel = [bool]$Payload.isLabel
  if ($preHealth.isLan -and $preHealth.lanIp) {
    $targetIp = [string]$preHealth.lanIp
    $targetPort = if ($preHealth.lanPort) { [int]$preHealth.lanPort } else { 9100 }
    $lanMode = "Direct LAN ESC*33 (${targetIp}:${targetPort})"
    $usedCitizenDriver = $false
    $driverErr = ''
    $sentLen = 0
    if ($isLabel -and (-not [string]::IsNullOrWhiteSpace([string]$Payload.rawBase64))) {
      $lblBytes = [Convert]::FromBase64String([string]$Payload.rawBase64)
      [GoldleafLanPrinter]::SendRaw($targetIp, $targetPort, $lblBytes)
      $sentLen = $lblBytes.Length
      $lanMode = "Direct LAN Label Raw (${targetIp}:${targetPort})"
      return @{
        ok=$true; printer=$printer; width="$($Payload.widthMm)mm"; height="$($Payload.heightMm)mm";
        mode=$lanMode; connectionType='LAN / Wi-Fi'; port="${targetIp}:${targetPort}";
        offline=$false; jobCount=0; warning=''
      }
    }
    # Use pure 1:1 native ESC * 33 203-DPI raster on LAN/Wi-Fi TCP 9100 (ZERO Windows GDI 576->574 NearestNeighbor letter distortion & exact Left==Right paper centering!)
    $isCitizenLan = ($printer -match 'CITIZEN|CT-D150') -or ($driverProfile -match 'citizen')
    $escBytes = [GoldleafLanPrinter]::BuildEscPosRaster($raw, $widthMm, $isCitizenLan)
    [GoldleafLanPrinter]::SendRaw($targetIp, $targetPort, $escBytes)
    $sentLen = $escBytes.Length
    $lanMode = if ($isCitizenLan) { "Direct LAN 1:1 Native 560-Dot Centered (${targetIp}:${targetPort})" } else { "Direct LAN 1:1 ESC*33 (${targetIp}:${targetPort})" }
    try {
      $logDir = Join-Path $env:LOCALAPPDATA 'Goldleaf'
      if (Test-Path $logDir) {
        $srcDim = ''
        try { $msD = New-Object IO.MemoryStream(,$raw); $imD = [Drawing.Image]::FromStream($msD); $srcDim = "$($imD.Width)x$($imD.Height)"; $imD.Dispose(); $msD.Dispose() } catch {}
        $entry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | v$($script:HelperVersion) | printer=$printer | target=${targetIp}:${targetPort} | mode=$lanMode | png=$($raw.Length)B ($srcDim) | sent=${sentLen}B | driverErr=$driverErr"
        Set-Content -Path (Join-Path $logDir 'last-print.log') -Value $entry -Encoding UTF8 -ErrorAction SilentlyContinue
      }
    } catch {}
    return @{
      ok=$true; printer=$printer; width="${widthMm}mm"; height='exact-lan';
      mode=$lanMode;
      connectionType='LAN / Ethernet'; port="${targetIp}:${targetPort}";
      offline=$false; jobCount=0; warning=''
    }
  }

  # Route 2: Windows Installed Thermal / Label Printer (Exact Label XPS, Citizen Driver, or Universal Receipt XPS)
  $isLabel = [bool]$Payload.isLabel
  $ms=New-Object IO.MemoryStream(,$raw);$image=[Drawing.Image]::FromStream($ms)
  try{
    if($isLabel){
      $lblW = if($Payload.widthMm){ [double]$Payload.widthMm } else { 50.0 }
      $lblH = if($Payload.heightMm){ [double]$Payload.heightMm } else { 25.0 }
      [GoldleafExactReceiptPrinter]::PrintLabelPng($printer,$raw,$lblW,$lblH)
      $health = Get-PrinterHealth $printer
      return @{ok=$true;printer=$printer;width="${lblW}mm";height="${lblH}mm";mode='Exact Label XPS';offline=$health.offline;jobCount=$health.jobCount;warning=$health.warning}
    }
    $useCitizenForm = ($widthMm -ne 58) -and ($driverProfile -ne 'universal-thermal') -and (Test-CitizenForm $printer)
    if($useCitizenForm){
      [GoldleafDriverPrinter]::PrintPng($printer,$raw)
      $health = Get-PrinterHealth $printer
      return @{ok=$true;printer=$printer;width='72mm';height='279mm driver form';mode='Citizen Windows driver';offline=$health.offline;jobCount=$health.jobCount;warning=$health.warning}
    }
    [GoldleafExactReceiptPrinter]::PrintPng($printer,$raw,$widthMm)
    $health = Get-PrinterHealth $printer
    return @{ok=$true;printer=$printer;width="${widthMm}mm";height='exact';mode='Universal thermal driver';offline=$health.offline;jobCount=$health.jobCount;warning=$health.warning}
  }finally{$image.Dispose();$ms.Dispose()}
}

$server = New-Object GoldleafHttpServer($Port)
Write-Host "Goldleaf Citizen USB + LAN print helper v$($script:HelperVersion) ready on 127.0.0.1:$Port"
try {
  while ($true) {
    $req = $server.Take()
    $client = $req.Client
    $stream = $req.Stream
    $method = $req.Method
    $path = $req.Path
    $body = $req.Body
    $script:CurrentOrigin = [string]$req.Origin
    $handedOffAsync = $false
    try {
      if ($method -eq 'GET' -and $path -eq '/health') {
        Send-Response $stream 200 (@{ok=$true;version=$script:HelperVersion;lanSupport=$true;biometricSupport=$script:WinBioReady;security='hardened-origin-rfc1918-png';service='Goldleaf Secured USB + LAN Print Bridge'}|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'GET' -and $path -eq '/security-status') {
        $recNames = @('snippingtool','screenclippinghost','screensketch','obs64','obs32','obs','sharex','bdcam','bandicam','camrecorder','camtasiastudio','camtasiarecorder','loom','screenrec','icecreamscreenrecorder','flashbackrecorder','debut','xsplit.core','fraps','dxtory','apowerrec','movaviscreenrecorder','greenshot','lightshot','picpick','flameshot','gyazo')
        $activeRecs = @()
        try {
          foreach ($proc in @(Get-Process -ErrorAction SilentlyContinue)) {
            $pn = ([string]$proc.ProcessName).ToLowerInvariant()
            if ($recNames -contains $pn) { $activeRecs += $proc.ProcessName }
            elseif ($pn -eq 'gamebar' -and $proc.MainWindowHandle -ne [IntPtr]::Zero) { $activeRecs += 'Xbox Game Bar' }
          }
        } catch {}
        $activeRecs = @($activeRecs | Select-Object -Unique)
        Send-Response $stream 200 (@{ok=$true;recorders=$activeRecs;count=$activeRecs.Count}|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'GET' -and $path -eq '/biometric/status') {
        $bst = Get-WindowsBiometricStatus
        Send-Response $stream 200 ($bst|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'POST' -and $path -eq '/biometric/cancel') {
        [GoldleafWinBio]::CancelActive()
        Send-Response $stream 200 '{"ok":true,"canceled":true}'; continue
      }
      if ($method -eq 'POST' -and $path -eq '/biometric/verify') {
        $handedOffAsync = $true
        [GoldleafWinBio]::StartVerifyAsync($client, $stream, $script:CurrentOrigin, (Join-Path $env:LOCALAPPDATA 'Goldleaf'))
        continue
      }
      if ($method -eq 'GET' -and $path -like '/lan-scan*') {
        $lanPrinters = @(Discover-LanPrinters -Fresh)
        $subnets = @(Get-LocalLanPrefixes)
        Send-Response $stream 200 (@{ok=$true;version=$script:HelperVersion;subnets=$subnets;printers=$lanPrinters}|ConvertTo-Json -Compress -Depth 4); continue
      }
      if ($method -eq 'GET' -and $path -like '/status*') {
        $qPrinter=''
        $qChannel=''
        if ($path -match '[?&]printer=([^&]*)') { $qPrinter=[Net.WebUtility]::UrlDecode($Matches[1]) }
        if ($path -match '[?&]channel=([^&]*)') { $qChannel=[Net.WebUtility]::UrlDecode($Matches[1]) }
        $freshFlag = ($path -match '[?&]fresh=1')
        $resolvedTarget = if([string]::IsNullOrWhiteSpace($qPrinter)){ Resolve-DefaultThermalPrinter } else { $qPrinter }
        $h = Get-PrinterHealth $resolvedTarget -Fresh:$freshFlag -ChannelHint $qChannel
        Send-Response $stream 200 (@{ok=$true;version=$script:HelperVersion;lanSupport=$true;printer=$resolvedTarget;found=$h.found;isLan=[bool]$h.isLan;lanIp=$h.lanIp;lanPort=$h.lanPort;online=$h.online;offline=$h.offline;port=$h.port;connectionType=$h.connectionType;jobCount=$h.jobCount;warning=$h.warning}|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'GET' -and $path -like '/printers*') {
        $freshFlag = ($path -match '[?&]fresh=1')
        $scanLan = ($path -notmatch '[?&]scanLan=0')
        $details=@(Get-AllPrinterDetails -Fresh:$freshFlag -IncludeLan:$scanLan)
        $printers=@($details | ForEach-Object { $_.name })
        $defDoc=New-Object Drawing.Printing.PrintDocument
        $defName=try{$defDoc.PrinterSettings.PrinterName}catch{''}finally{$defDoc.Dispose()}
        Send-Response $stream 200 (@{ok=$true;version=$script:HelperVersion;lanSupport=$true;printers=$printers;details=$details;defaultPrinter=$defName}|ConvertTo-Json -Compress -Depth 4); continue
      }
      if ($method -eq 'POST' -and $path -eq '/lan-test') {
        $payload=$body|ConvertFrom-Json
        $lanSpec = Parse-LanSpec ([string]$payload.printer) $payload
        if (-not $lanSpec.isLan) { throw 'Enter a valid LAN IP address (e.g. 192.168.29.147)' }
        if (-not [GoldleafLanPrinter]::TestPort($lanSpec.ip, $lanSpec.port, 1200)) {
          throw "Printer $($lanSpec.ip):$($lanSpec.port) is unreachable on this LAN."
        }
        [GoldleafLanPrinter]::PrintTestSlip($lanSpec.ip, $lanSpec.port, [string]$payload.shopName, [string]$payload.printer)
        Send-Response $stream 200 (@{ok=$true;ip=$lanSpec.ip;port=$lanSpec.port;message="LAN Test Slip printed on $($lanSpec.ip):$($lanSpec.port)"}|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'POST' -and $path -eq '/clear-spooler') {
        $cleared = 0
        try {
          foreach ($p in @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)) {
            foreach ($j in @(Get-PrintJob -PrinterName $p.Name -ErrorAction SilentlyContinue)) {
              Remove-PrintJob -PrinterName $p.Name -ID $j.Id -ErrorAction SilentlyContinue
              $cleared++
            }
          }
        } catch {}
        Send-Response $stream 200 (@{ok=$true;cleared=$cleared}|ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'POST' -and $path -eq '/print-form') {
        $fields=@{}
        foreach ($pair in ($body-split'&')) { $kv=$pair-split'=',2; if ($kv.Count -eq 2) { $fields[[Net.WebUtility]::UrlDecode($kv[0])]=[Net.WebUtility]::UrlDecode($kv[1]) } }
        $payload=[PSCustomObject]@{printer=$fields.printer;driverProfile=$fields.driverProfile;imageDataUrl=$fields.imageDataUrl;widthMm=$fields.widthMm;cut=$fields.cut}; $result=Print-Receipt $payload
        Send-Response $stream 200 '<!doctype html><title>Goldleaf Print</title><body style="font:14px Segoe UI;padding:20px">Receipt sent to Citizen printer.<script>setTimeout(()=>window.close(),350)</script></body>' 'text/html'; continue
      }
      if ($method -eq 'POST' -and $path -eq '/bt-print') {
        $payload = $body | ConvertFrom-Json
        $res = Send-BluetoothComRaw ([string]$payload.port) ([string]$payload.rawBase64)
        Send-Response $stream 200 ($res | ConvertTo-Json -Compress); continue
      }
      if ($method -eq 'POST' -and $path -eq '/print') {
        $payload=$body|ConvertFrom-Json
        $result=Print-Receipt $payload
        Send-Response $stream 200 ($result|ConvertTo-Json -Compress); continue
      }
      Send-Response $stream 404 '{"ok":false,"error":"Not found"}'
    } catch {
      try { Send-Response $stream 500 ((@{ok=$false;error=$_.Exception.Message}|ConvertTo-Json -Compress)) } catch {}
    } finally {
      if (-not $handedOffAsync) { try { $client.Close() } catch {} }
    }
  }
} finally {
  $server.Stop()
}
