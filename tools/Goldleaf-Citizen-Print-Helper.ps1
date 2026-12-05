param([int]$Port = 17655)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.Runtime.InteropServices;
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
          // USB receipt drivers can block indefinitely when a large raster is
          // handed to WritePrinter in one call.  Feed the spooler in modest
          // chunks so the CT-D150 can consume the job continuously.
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
  static Bitmap ToSharpMonochrome(Image source) {
    // Scale cleanly to native 203-DPI Citizen CT-D150 print head dot width (544 dots = 68mm @ 203 DPI)
    // BEFORE thresholding so thin Gross/Less/Net/Wastage/MC strokes stay thick, crisp & pitch-black.
    const int targetW = 544;
    int targetH = Math.Max(1, (int)Math.Ceiling(source.Height * (targetW / (double)Math.Max(1, source.Width))));
    Bitmap bitmap=new Bitmap(targetW,targetH,PixelFormat.Format24bppRgb);
    bitmap.SetResolution(203f, 203f);
    using(Graphics graphics=Graphics.FromImage(bitmap)) {
      graphics.Clear(Color.White);
      graphics.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      graphics.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
      graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.HighQuality;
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
          byte value=(byte)(luma<232?0:255);
          pixels[i]=pixels[i+1]=pixels[i+2]=value;
        }
      }
      Marshal.Copy(pixels,0,data.Scan0,length);
    } finally { bitmap.UnlockBits(data); }
    return bitmap;
  }
  public static void PrintPng(string printer, byte[] png) {
    using(var ms=new MemoryStream(png))
    using(var source=Image.FromStream(ms))
    using(var image=ToSharpMonochrome(source))
    using(var doc=new PrintDocument()) {
      doc.PrinterSettings.PrinterName=printer;
      if(!doc.PrinterSettings.IsValid) throw new InvalidOperationException("Printer not available: "+printer);
      doc.PrintController=new StandardPrintController();
      const int paperWidth=283; // 72 mm CT-D150 imageable width
      const int maxImageWidth=268; // Citizen CT-D150 driver-safe printable width
      PaperSize paper=null;
      foreach(PaperSize candidate in doc.PrinterSettings.PaperSizes) {
        if(candidate.PaperName=="80(72) x 279mm") { paper=candidate; break; }
      }
      if(paper==null) throw new InvalidOperationException("Citizen 80(72) x 279mm form is unavailable");
      int maxImageHeight=Math.Max(1,paper.Height-6);
      int imageWidth=Math.Min(maxImageWidth,(int)Math.Floor(image.Width*(maxImageHeight/(double)image.Height)));
      imageWidth=Math.Max(1,imageWidth);
      int imageHeight=Math.Max(1,(int)Math.Ceiling(image.Height*(imageWidth/(double)image.Width)));
      doc.DefaultPageSettings.PaperSize=paper;
      doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
      doc.OriginAtMargins=false;
      int left=(paperWidth-imageWidth)/2;
      doc.PrintPage+=(sender,e)=>{
        e.Graphics.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
        e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.None;
        e.Graphics.DrawImage(image,left,0,imageWidth,imageHeight);
        e.HasMorePages=false;
      };
      doc.Print();
    }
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
    double rollWidthMm = widthMm == 58 ? 50.0 : 72.0;
    double imgWidthMm = widthMm == 58 ? 48.0 : 68.0;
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
}
"@ -ReferencedAssemblies $xpsRefs
function Send-Response {
  param($Stream,[int]$Status=200,[string]$Body='{"ok":true}',[string]$Type='application/json')
  $reason=if($Status -eq 200){'OK'}else{'Error'};$bytes=[Text.Encoding]::UTF8.GetBytes($Body);$crlf=[string][char]13+[char]10
  $head="HTTP/1.1 $Status $reason${crlf}Content-Type: $Type; charset=utf-8${crlf}Content-Length: $($bytes.Length)${crlf}Access-Control-Allow-Origin: *${crlf}Access-Control-Allow-Methods: GET, POST, OPTIONS${crlf}Access-Control-Allow-Headers: Content-Type${crlf}Access-Control-Allow-Private-Network: true${crlf}Connection: close${crlf}${crlf}"
  $headBytes=[Text.Encoding]::ASCII.GetBytes($head);$Stream.Write($headBytes,0,$headBytes.Length);if($bytes.Length){$Stream.Write($bytes,0,$bytes.Length)};$Stream.Flush()
}
function Find-HeaderEnd([byte[]]$Data,[int]$Count){for($i=0;$i -le $Count-4;$i++){if($Data[$i]-eq 13-and$Data[$i+1]-eq 10-and$Data[$i+2]-eq 13-and$Data[$i+3]-eq 10){return $i}};return -1}
function Print-WithCitizenDriver($Printer,$Image){
  $doc=New-Object Drawing.Printing.PrintDocument
  try{
    $doc.PrinterSettings.PrinterName=$Printer
    if(-not $doc.PrinterSettings.IsValid){throw "Printer not available: $Printer"}
    $doc.PrintController=New-Object Drawing.Printing.StandardPrintController
    # PaperSize uses 1/100 inch. Keep the 68 mm raster centred on 80 mm
    # media and make the page only as tall as its actual receipt content.
    # The CT-D150 exposes 72.07 mm as its maximum imageable/custom width,
    # even though the physical roll is 80 mm.  283 hundredths inch is 72 mm.
    $paperWidth=283
    $imageWidth=268
    $imageHeight=[Math]::Max(1,[int][Math]::Ceiling($Image.Height*($imageWidth/[double]$Image.Width)))
    # This driver blocks on ad-hoc GDI paper forms despite advertising custom
    # media. Use its own shortest 72 mm roll form, which is also what the
    # successful Windows test page uses.
    $paper=$doc.PrinterSettings.PaperSizes | Where-Object {$_.PaperName -eq '80(72) x 279mm'} | Select-Object -First 1
    if(-not $paper){throw 'Citizen 80(72) x 279mm paper form is unavailable'}
    $paperHeight=$paper.Height
    $doc.DefaultPageSettings.PaperSize=$paper
    $doc.DefaultPageSettings.Margins=New-Object Drawing.Printing.Margins(0,0,0,0)
    $doc.OriginAtMargins=$false
    $left=[int][Math]::Floor(($paperWidth-$imageWidth)/2)
    $handler=[Drawing.Printing.PrintPageEventHandler]{param($sender,$e)
      $e.Graphics.DrawImage($Image,$left,0,$imageWidth,$imageHeight)
      $e.HasMorePages=$false
    }.GetNewClosure()
    $doc.add_PrintPage($handler)
    try{$doc.Print()}finally{$doc.remove_PrintPage($handler)}
    return @{ok=$true;printer=$Printer;width=$paperWidth;height=$paperHeight;mode='Citizen Windows driver'}
  }finally{$doc.Dispose()}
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
  if ($PortName -match '^(IP_|WSD|TCP|\\\\|HTTP|CNBJNP|LPR)') { return 'Wi-Fi / Network' }
  if ($PortName -match '^(BTH|COM|BLUETOOTH)') { return 'Bluetooth' }
  if ($PortName -match '^(PORTPROMPT|FILE|NUL|SHRFAX|PDF|AD_Port)') { return 'Virtual' }
  return 'Local'
}
function Test-UsbPrinterConnected([string]$PrinterName) {
  try {
    $devs = @(Get-CimInstance -ClassName Win32_PnPEntity -Filter "Status='OK'" -ErrorAction SilentlyContinue | Where-Object {
      $_.PNPClass -in @('Printer','USB') -and (
        $_.Name -match 'USB Printing Support' -or
        ($PrinterName -and $_.Name -like "*$PrinterName*") -or
        $_.Name -match 'CITIZEN|CT-D150|Thermal|POS|EPSON|TVS|Rugtek'
      )
    })
    return ($devs.Count -gt 0)
  } catch { return $true }
}
$script:HealthCache = @{}
function Get-PrinterHealth([string]$Printer, [switch]$Fresh) {
  try {
    $cacheKey = [string]$Printer
    if (-not $Fresh -and $script:HealthCache.ContainsKey($cacheKey)) {
      $entry = $script:HealthCache[$cacheKey]
      if (([DateTime]::UtcNow - $entry.at).TotalSeconds -lt 5) { return $entry.val }
    }
    $p = Get-CimInstance -ClassName Win32_Printer -Filter ("Name='" + ($Printer -replace "'","''") + "'") -ErrorAction SilentlyContinue
    if (-not $p) {
      $res = @{ found=$false; online=$false; offline=$true; status='NotInstalled'; port=''; connectionType='None'; jobCount=0; warning="Printer '$Printer' is not installed on this PC." }
      $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
      return $res
    }
    $port = [string]$p.PortName
    $connType = Get-ConnectionType $port
    $stateInt = [int]$p.PrinterState
    $isOff = [bool]$p.WorkOffline -or ($p.PrinterStatus -eq 7) -or (($stateInt -band 128) -ne 0) -or ($p.DetectedErrorState -in @(4,5,6,7,8,9,10,11))
    $jobs = 0
    try { $jobs = @(Get-PrintJob -PrinterName $Printer -ErrorAction SilentlyContinue).Count } catch {}
    $warn = ''
    if ($isOff) {
      $warn = "Printer '$Printer' ($connType · $port) is OFFLINE on this PC ($jobs job(s) queued)."
    }
    $res = @{ found=$true; online=(-not $isOff); offline=$isOff; status=([string]$p.PrinterStatus); port=$port; connectionType=$connType; jobCount=$jobs; warning=$warn }
    $script:HealthCache[$cacheKey] = @{ at=[DateTime]::UtcNow; val=$res }
    return $res
  } catch {
    return @{ found=$false; online=$false; offline=$true; status='Unknown'; port=''; connectionType='Unknown'; jobCount=0; warning='' }
  }
}
$script:AllDetailsCache = $null
$script:AllDetailsAt = [DateTime]::MinValue
function Get-AllPrinterDetails([switch]$Fresh) {
  if (-not $Fresh -and $script:AllDetailsCache -ne $null -and (([DateTime]::UtcNow - $script:AllDetailsAt).TotalSeconds -lt 8)) {
    return $script:AllDetailsCache
  }
  $list = @()
  try {
    $all = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction SilentlyContinue)
    foreach ($p in $all) {
      $h = Get-PrinterHealth $p.Name -Fresh:$Fresh
      $list += @{ name=[string]$p.Name; port=$h.port; connectionType=$h.connectionType; online=$h.online; jobCount=$h.jobCount; default=[bool]$p.Default }
    }
  } catch {}
  $script:AllDetailsCache = $list
  $script:AllDetailsAt = [DateTime]::UtcNow
  return $list
}
$script:LastPrintHash = ''
$script:LastPrintAt = [DateTime]::MinValue
function Print-Receipt($Payload){
  $printer=[string]$Payload.printer;if([string]::IsNullOrWhiteSpace($printer)){$printer='CITIZEN CT-D150'}
  $driverProfile=[string]$Payload.driverProfile
  $forceReprint=[bool]$Payload.forceReprint
  $requireOnline=[bool]$Payload.requireOnline
  $widthMm=if($Payload.widthMm -and ([int]$Payload.widthMm -eq 58)){58}else{80}
  $preHealth = Get-PrinterHealth $printer -Fresh
  if ($requireOnline -and (-not $preHealth.online)) {
    return @{ok=$false;offline=$true;printer=$printer;connectionType=$preHealth.connectionType;jobCount=$preHealth.jobCount;error=$preHealth.warning}
  }
  $encoded=[string]$Payload.imageDataUrl;if($encoded -notmatch '^data:image/png;base64,'){throw 'Invalid receipt image'}
  $raw=[Convert]::FromBase64String(($encoded-replace'^data:image/png;base64,',''))
  $sha=[System.Security.Cryptography.SHA256]::Create()
  $hash=[BitConverter]::ToString($sha.ComputeHash($raw))
  $sha.Dispose()
  if(-not $forceReprint -and $hash -eq $script:LastPrintHash -and (([DateTime]::UtcNow - $script:LastPrintAt).TotalSeconds -lt 10)){
    return @{ok=$true;printer=$printer;duplicateSkipped=$true;mode='Duplicate guard'}
  }
  $script:LastPrintHash = $hash
  $script:LastPrintAt = [DateTime]::UtcNow
  $ms=New-Object IO.MemoryStream(,$raw);$image=[Drawing.Image]::FromStream($ms)
  try{
    $useCitizenForm = ($widthMm -ne 58) -and ($driverProfile -ne 'universal-thermal') -and (Test-CitizenForm $printer)
    if($useCitizenForm){
      # Run the print callback inside compiled code. A PowerShell event callback
      # can deadlock the hidden helper runspace even when the driver is healthy.
      [GoldleafDriverPrinter]::PrintPng($printer,$raw)
      $health = Get-PrinterHealth $printer
      return @{ok=$true;printer=$printer;width='72mm';height='279mm driver form';mode='Citizen Windows driver';offline=$health.offline;jobCount=$health.jobCount;warning=$health.warning}
    }
    [GoldleafExactReceiptPrinter]::PrintPng($printer,$raw,$widthMm)
    $health = Get-PrinterHealth $printer
    return @{ok=$true;printer=$printer;width="${widthMm}mm";height='exact';mode='Universal thermal driver';offline=$health.offline;jobCount=$health.jobCount;warning=$health.warning}
    <# Legacy ESC/POS fallback retained for older installations.
    $dotWidth=512
    $dotHeight=[Math]::Max(1,[int][Math]::Ceiling($image.Height*($dotWidth/[double]$image.Width)))
    $bmp=New-Object Drawing.Bitmap($dotWidth,$dotHeight,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
    try{
      $g=[Drawing.Graphics]::FromImage($bmp)
      try{
        $g.Clear([Drawing.Color]::White)
        $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.DrawImage($image,0,0,$dotWidth,$dotHeight)
      }finally{$g.Dispose()}
      $rowBytes=[int][Math]::Ceiling($dotWidth/8.0)
      $bytes=[Collections.Generic.List[byte]]::new()
      $bytes.AddRange([byte[]]@(0x1B,0x40,0x1B,0x61,0x00,0x1D,0x4C,0x00,0x00))
      $bytes.AddRange([byte[]]@(0x1D,0x76,0x30,0x00,($rowBytes-band 0xFF),(($rowBytes-shr 8)-band 0xFF),($dotHeight-band 0xFF),(($dotHeight-shr 8)-band 0xFF)))
      for($y=0;$y-lt$dotHeight;$y++){
        for($bx=0;$bx-lt$rowBytes;$bx++){
          $value=0
          for($bit=0;$bit-lt 8;$bit++){
            $x=$bx*8+$bit
            if($x-lt$dotWidth){
              $p=$bmp.GetPixel($x,$y)
              $luma=(299*[int]$p.R+587*[int]$p.G+114*[int]$p.B)/1000
              if($luma-lt 190){$value=$value-bor(0x80-shr$bit)}
            }
          }
          $bytes.Add([byte]$value)
        }
      }
      $bytes.AddRange([byte[]]@(0x0A,0x1D,0x56,0x42,0x00))
      [GoldleafRawPrinter]::Send($printer,$bytes.ToArray())
    }finally{$bmp.Dispose()}
    return @{ok=$true;printer=$printer;widthDots=$dotWidth;heightDots=$dotHeight;mode='ESC-POS raw'}
    #>
  }finally{$image.Dispose();$ms.Dispose()}
}

$listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Port);$listener.Start();Write-Host "Goldleaf Citizen print helper ready on 127.0.0.1:$Port"
try{while($true){
  $client=$listener.AcceptTcpClient()
  try{
    $stream=$client.GetStream();$buffer=New-Object byte[] 65536;$data=New-Object byte[] 0;$headerEnd=-1
    while($headerEnd-lt 0){$n=$stream.Read($buffer,0,$buffer.Length);if($n-le 0){break};$old=$data.Length;[Array]::Resize([ref]$data,$old+$n);[Array]::Copy($buffer,0,$data,$old,$n);$headerEnd=Find-HeaderEnd $data $data.Length;if($data.Length-gt 1048576){throw 'Request headers too large'}}
    if($headerEnd-lt 0){continue};$header=[Text.Encoding]::ASCII.GetString($data,0,$headerEnd);$first=($header-split'\r\n')[0];$parts=$first-split' ';$method=$parts[0];$path=$parts[1];$contentLength=0
    if($header-match'(?im)^Content-Length:\s*(\d+)'){$contentLength=[int]$Matches[1]};$bodyStart=$headerEnd+4
    while(($data.Length-$bodyStart)-lt$contentLength){$n=$stream.Read($buffer,0,$buffer.Length);if($n-le 0){break};$old=$data.Length;[Array]::Resize([ref]$data,$old+$n);[Array]::Copy($buffer,0,$data,$old,$n)}
    if($method-eq'OPTIONS'){Send-Response $stream;continue};
    if($method-eq'GET'-and$path-eq'/health'){
      Send-Response $stream 200 '{"ok":true,"version":"2.34.0","service":"Goldleaf Citizen & Universal Print Bridge"}';continue
    }
    if($method-eq'GET'-and$path-like'/status*'){
      $qPrinter='CITIZEN CT-D150'
      if($path -match '[?&]printer=([^&]+)'){$qPrinter=[Net.WebUtility]::UrlDecode($Matches[1])}
      $freshFlag = ($path -match '[?&]fresh=1')
      $h = Get-PrinterHealth $qPrinter -Fresh:$freshFlag
      Send-Response $stream 200 (@{ok=$true;version='2.34.0';printer=$qPrinter;found=$h.found;online=$h.online;offline=$h.offline;port=$h.port;connectionType=$h.connectionType;jobCount=$h.jobCount;warning=$h.warning}|ConvertTo-Json -Compress);continue
    }
    if($method-eq'GET'-and$path-eq'/printers'){
      $printers=@([System.Drawing.Printing.PrinterSettings]::InstalledPrinters)
      $details=@(Get-AllPrinterDetails)
      $defDoc=New-Object Drawing.Printing.PrintDocument
      $defName=try{$defDoc.PrinterSettings.PrinterName}catch{''}finally{$defDoc.Dispose()}
      Send-Response $stream 200 (@{ok=$true;version='2.34.0';printers=$printers;details=$details;defaultPrinter=$defName}|ConvertTo-Json -Compress);continue
    }
    if($method-eq'POST'-and$path-eq'/print-form'){
      $body=[Text.Encoding]::UTF8.GetString($data,$bodyStart,$contentLength);$fields=@{}
      foreach($pair in ($body-split'&')){$kv=$pair-split'=',2;if($kv.Count-eq 2){$fields[[Net.WebUtility]::UrlDecode($kv[0])]=[Net.WebUtility]::UrlDecode($kv[1])}}
      $payload=[PSCustomObject]@{printer=$fields.printer;driverProfile=$fields.driverProfile;imageDataUrl=$fields.imageDataUrl;widthMm=$fields.widthMm;cut=$fields.cut};$result=Print-Receipt $payload
      Send-Response $stream 200 '<!doctype html><title>Goldleaf Print</title><body style="font:14px Segoe UI;padding:20px">Receipt sent to Citizen printer.<script>setTimeout(()=>window.close(),350)</script></body>' 'text/html';continue
    }
    if($method-eq'POST'-and$path-eq'/print'){$json=[Text.Encoding]::UTF8.GetString($data,$bodyStart,$contentLength);$payload=$json|ConvertFrom-Json;$result=Print-Receipt $payload;Send-Response $stream 200 ($result|ConvertTo-Json -Compress);continue}
    Send-Response $stream 404 '{"ok":false,"error":"Not found"}'
  }catch{try{Send-Response $stream 500 ((@{ok=$false;error=$_.Exception.Message}|ConvertTo-Json -Compress))}catch{}}finally{$client.Close()}
}}finally{$listener.Stop()}
