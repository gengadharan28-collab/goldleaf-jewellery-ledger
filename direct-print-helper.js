(function(){
  'use strict';
  const HELPER='http://127.0.0.1:17655';
  const THERMAL=new Set(['thermal-80','thermal-estimate-80','thermal-estimate-grid-80','thermal-58','thermal-estimate-58']);
  let lastPrintAt=0;

  function notify(message,type){
    if(typeof window.say==='function') window.say(message,type);
  }
  async function helperReady(){
    const ctl=new AbortController();
    const timer=setTimeout(()=>ctl.abort(),650);
    try{
      const res=await fetch(HELPER+'/health',{cache:'no-store',signal:ctl.signal});
      return res.ok;
    }catch(_){return false;}finally{clearTimeout(timer);}
  }
  async function listLocalPrinters(){
    const ctl=new AbortController();
    const timer=setTimeout(()=>ctl.abort(),900);
    try{
      const res=await fetch(HELPER+'/printers',{cache:'no-store',signal:ctl.signal});
      if(!res.ok) return null;
      const data=await res.json().catch(()=>null);
      return data&&data.ok!==false?data:null;
    }catch(_){return null;}finally{clearTimeout(timer);}
  }
  function resolveThermalSettings(cfg,mode,template){
    const shopName=String(cfg?.shopName||goldleafContext?.shop_name||'').toLowerCase();
    const isLegacySriRenuka=/sri\s*renuga/i.test(shopName);
    const widthMm=(template==='thermal-58'||template==='thermal-estimate-58'||cfg?.thermalSize==='2inch')?58:80;
    const defaultPrinter=isLegacySriRenuka?'CITIZEN CT-D150':'';
    const printerName=String(cfg?.thermalPrinterName||defaultPrinter||'').trim()||(isLegacySriRenuka?'CITIZEN CT-D150':'');
    const driverProfile=cfg?.thermalDriverProfile||(isLegacySriRenuka?'citizen-ctd150':'auto');
    const printMode=cfg?.thermalPrintMode||(isLegacySriRenuka?'helper':'auto');
    return {widthMm,printerName,driverProfile,printMode,isLegacySriRenuka};
  }
  async function ensureRasterizer(){
    if(window.html2canvas) return true;
    await new Promise((resolve,reject)=>{
      const existing=document.querySelector('script[data-goldleaf-html2canvas]');
      if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return;}
      const s=document.createElement('script');
      s.src='./html2canvas.min.js?v=1.4.1';
      s.dataset.goldleafHtml2canvas='1';
      s.onload=resolve;s.onerror=reject;document.head.appendChild(s);
    }).catch(()=>null);
    return !!window.html2canvas;
  }
  function sharpenThermalEstimate(canvas){
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context)return;
    const w=canvas.width,h=canvas.height;
    const image=context.getImageData(0,0,w,h);
    const pixels=image.data;
    for(let i=0;i<pixels.length;i+=4){
      const luminance=(299*pixels[i]+587*pixels[i+1]+114*pixels[i+2])/1000;
      const val=luminance<170?0:255;
      pixels[i]=pixels[i+1]=pixels[i+2]=val;
      pixels[i+3]=255;
    }
    context.putImageData(image,0,0);
  }
  async function renderReceipt(model,mode,template,widthMm=80){
    if(!(await ensureRasterizer())) throw new Error('Receipt renderer unavailable');
    const cfg=pdfConfig(mode);
    const boxW=widthMm===58?50:72;
    const sharpEstimate=mode==='retail'&&(model.kind==='estimate'||template.startsWith('thermal-estimate-'));
    const frame=document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');
    // Render a slightly wider white canvas than the receipt.  The CT-D150 raw
    // raster path has a small non-printable edge; this safety gutter prevents
    // the right-most column and amounts from being clipped on paper.
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:'+boxW+'mm;height:10px;border:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(frame);
    const doc=frame.contentDocument;
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><style>'
      +'html{margin:0!important;padding:0!important;width:'+boxW+'mm!important;background:#fff!important;}body{margin:0!important;padding:0!important;width:'+boxW+'mm!important;box-sizing:border-box!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      +PDF_DOCUMENT_CSS
      +'.gl-pdf-thermal,.pdf-thermal-ticket,.pdf-thermal-estimate-grid-80{display:block!important;position:relative!important;margin:0!important;width:'+boxW+'mm!important;max-width:'+boxW+'mm!important;height:auto!important;padding:0!important;border:'+(sharpEstimate?'0':'2px solid #000')+'!important;box-sizing:border-box!important;box-shadow:none!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      +'.gl-pdf,.gl-pdf *{color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:0!important;font-weight:400!important;text-rendering:geometricPrecision!important}'
      +'.grid80-top,.grid80-product-total,.grid80-summary-row.grid80-highlight,.est-plain-head,.est-plain-highlight,.thermal-items-head,.thermal-total-highlight{border-top-width:1.5px!important;border-bottom-width:1.5px!important;border-color:#000!important}'
      +'.grid80-meta,.grid80-plain-item,.grid80-sec-label,.est-plain-item,.est-plain-section{border-color:#000!important;border-width:1px!important}'
      +(sharpEstimate?'.gl-pdf,.gl-pdf *,.gl-pdf b,.gl-pdf strong,.gl-pdf th,.gl-pdf td,.gl-pdf h1,.gl-pdf h2,.gl-pdf h3,.gl-pdf small,.gl-pdf span{font-family:monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:400!important;-webkit-text-stroke:0!important;text-shadow:none!important;text-rendering:geometricPrecision!important;background-color:transparent!important}.gl-pdf{background-color:#fff!important}':'')
      +'</style></head><body>'+pdfDocument(model,cfg,template)+'</body></html>');
    doc.close();
    try{
      await doc.fonts?.ready;
      await Promise.all(Array.from(doc.images||[]).map(img=>img.complete?Promise.resolve():new Promise(r=>{img.onload=img.onerror=r;})));
      const receipt=doc.querySelector('.pdf-thermal-estimate-grid-80,.pdf-thermal-ticket,.gl-pdf-thermal,.gl-pdf')||doc.body;
      const receiptHeight=Math.max(receipt.getBoundingClientRect().height,receipt.scrollHeight);
      frame.style.height=Math.ceil(receiptHeight+2)+'px';
      const canvas=await window.html2canvas(doc.body,{scale:3,useCORS:true,backgroundColor:'#ffffff',scrollX:0,scrollY:0,logging:false,width:Math.ceil(boxW*96/25.4),height:Math.ceil(receiptHeight+2)});
      sharpenThermalEstimate(canvas);
      return canvas.toDataURL('image/png');
    }finally{
      frame.remove();
    }
  }
  async function sendToLocalHelper(printer,imageDataUrl,widthMm,driverProfile,forceReprint=false){
    const res=await fetch(HELPER+'/print',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      cache:'no-store',
      body:JSON.stringify({printer:printer||'',driverProfile:driverProfile||'auto',imageDataUrl,widthMm:widthMm||80,cut:true,forceReprint:!!forceReprint})
    });
    const body=await res.text();
    if(!res.ok) throw new Error(body||'Thermal print helper rejected the print job');
    let result={};
    try{result=JSON.parse(body||'{}');}catch(_){}
    if(result.ok===false) throw new Error(result.error||'Thermal print failed');
    return result;
  }
  async function queueRemotePrint(imageDataUrl,printerName,widthMm){
    const shopId=(typeof goldleafContext!=='undefined'?goldleafContext?.shop_id:window.goldleafContext?.shop_id)||(typeof session!=='undefined'?session?.user?.id:null);
    if(typeof client==='undefined'||!client||typeof session==='undefined'||!session||!shopId){
      throw new Error('Sign in to send print jobs to your Laptop Print Station.');
    }
    const {error}=await client.from('goldleaf_print_jobs').insert({
      shop_id:shopId,
      printer:printerName||'CITIZEN CT-D150',
      image_data_url:imageDataUrl,
      width_mm:widthMm||80,
      status:'pending'
    });
    if(error) throw new Error(error.message||'Could not queue remote print job.');
    return true;
  }
  async function directPrint(model,mode,template,printOpts={}){
    if(!THERMAL.has(template)) return false;
    const cfg=typeof pdfConfig==='function'?pdfConfig(mode):{};
    const opts=resolveThermalSettings(cfg,mode,template);
    if(opts.printMode==='browser') return false;
    const forceReprint=!!printOpts?.forceReprint;
    const now=Date.now();
    if(!forceReprint && now-lastPrintAt<2500) return true;
    lastPrintAt=now;
    try{
      const localUp=await helperReady();
      if(localUp){
        const pLabel=opts.printerName||'Default Windows Thermal Printer';
        notify('Sending receipt to '+pLabel+'…');
        const imageDataUrl=await renderReceipt(model,mode,template,opts.widthMm);
        const res=await sendToLocalHelper(opts.printerName,imageDataUrl,opts.widthMm,opts.driverProfile,forceReprint);
        if(res && res.duplicateSkipped){
          notify('Duplicate print prevented automatically.');
        }else if(res && res.warning){
          notify(res.warning,{forceModal:true,tone:'danger',title:'Printer Offline / Attention'});
        }else{
          notify('Printed on '+pLabel);
        }
        return true;
      }
      if(cfg.remotePrintFromMobile){
        notify('Sending receipt to Laptop Print Station…');
        const imageDataUrl=await renderReceipt(model,mode,template,opts.widthMm);
        await queueRemotePrint(imageDataUrl,opts.printerName,opts.widthMm);
        notify('Sent to Laptop Print Station!');
        return true;
      }
      if(opts.printMode==='auto'){
        lastPrintAt=0;
        return false;
      }
      throw new Error('Local print bridge is not running on this PC (127.0.0.1:17655). Start the print helper or switch Thermal Print Mode to Browser 80mm Print.');
    }catch(err){
      lastPrintAt=0;
      throw err;
    }
  }
  let stationBusy=false;
  const TAB_ID='tab-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
  function acquireStationLease(){
    try{
      const raw=localStorage.getItem('gl_print_station_lease');
      const cur=raw?JSON.parse(raw):null;
      const now=Date.now();
      if(cur && cur.tab!==TAB_ID && (now-(cur.ts||0))<8000) return false;
      localStorage.setItem('gl_print_station_lease',JSON.stringify({tab:TAB_ID,ts:now}));
      return true;
    }catch(_){return true;}
  }
  async function pollRemotePrintJobs(manual){
    if(stationBusy) return;
    if(!manual && /Android|iPhone|iPad|iPod|Mobile|GoldleafAPK/i.test(navigator.userAgent||'')) return;
    const cfgR=typeof pdfConfig==='function'?pdfConfig('retail'):{};
    const cfgW=typeof pdfConfig==='function'?pdfConfig('wholesale'):{};
    const enabled=!!(cfgR.remotePrintStation||cfgW.remotePrintStation);
    if(!enabled&&!manual) return;
    if(!manual && !acquireStationLease()) return;
    const shopId=(typeof goldleafContext!=='undefined'?goldleafContext?.shop_id:window.goldleafContext?.shop_id)||(typeof session!=='undefined'?session?.user?.id:null);
    if(typeof client==='undefined'||!client||typeof session==='undefined'||!session||!shopId){
      if(manual) notify('Sign in to check mobile print queue.');
      return;
    }
    stationBusy=true;
    try{
      if(!(await helperReady())){
        if(manual) notify('Print bridge is not running on this laptop.');
        return;
      }
      const {data,error}=await client.from('goldleaf_print_jobs')
        .select('id,printer,image_data_url,width_mm')
        .eq('shop_id',shopId)
        .eq('status','pending')
        .order('created_at',{ascending:true})
        .limit(5);
      if(error){
        if(manual) notify('Print queue error: '+error.message,{forceModal:true,tone:'danger'});
        return;
      }
      if(!Array.isArray(data)||!data.length){
        if(manual) notify('No pending mobile print jobs.');
        return;
      }
      const shopPrinter=cfgR.thermalPrinterName||cfgW.thermalPrinterName||'CITIZEN CT-D150';
      const driverProf=cfgR.thermalDriverProfile||cfgW.thermalDriverProfile||'auto';
      for(const job of data){
        // Atomic conditional claim prevents 2 open laptop tabs from ever double-printing the same mobile job
        const {data:claimed,error:claimErr}=await client.from('goldleaf_print_jobs')
          .update({status:'printing'})
          .eq('id',job.id)
          .eq('status','pending')
          .select('id');
        if(claimErr || !Array.isArray(claimed) || !claimed.length) continue;
        const pName=job.printer||shopPrinter;
        try{
          const res=await sendToLocalHelper(pName,job.image_data_url,job.width_mm||80,driverProf,false);
          await client.from('goldleaf_print_jobs').update({status:'printed',printed_at:new Date().toISOString()}).eq('id',job.id);
          if(res && res.warning){
            notify(res.warning,{forceModal:true,tone:'danger',title:'Printer Offline / Attention'});
          }else{
            notify('Printed mobile job on '+pName);
          }
        }catch(jobErr){
          await client.from('goldleaf_print_jobs').update({status:'error',error_message:String(jobErr?.message||jobErr)}).eq('id',job.id);
          notify('Laptop print error: '+String(jobErr?.message||jobErr),{forceModal:true,tone:'danger'});
        }
      }
    }catch(_){}
    finally{stationBusy=false;}
  }
  setInterval(()=>pollRemotePrintJobs(false),3000);
  window.addEventListener('load',()=>setTimeout(()=>pollRemotePrintJobs(false),1500));
  window.addEventListener('goldleaf-v2-ready',()=>setTimeout(()=>pollRemotePrintJobs(false),800));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pollRemotePrintJobs(false);});
  // pdf-templates.js owns the single print entry point. Wrapping the global
  // function here can dispatch the Citizen job and Chrome's 279 mm dialog.
  window.goldleafDirectPrint={health:helperReady,listPrinters:listLocalPrinters,print:directPrint,pollRemote:pollRemotePrintJobs,helperUrl:HELPER};
})();
