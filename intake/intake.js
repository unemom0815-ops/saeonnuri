(() => {
  const form=document.getElementById('intake'), button=form.querySelector('.submit');
  const status=document.getElementById('intake-status');
  let widget, token='', busy=false, completed=false, submissionError='';
  // Store only a random request ID, never customer details, on this device.
  let requestId=crypto.randomUUID();
  const display=message=>{status.textContent=message;};
  button.disabled=true;
  window.intakeTurnstileReady=async()=>{
    try {
      const res=await fetch('https://saeonnuri-realestate.pages.dev/api/intake-config',{cache:'no-store'}), config=await res.json();
      if(!res.ok || !config.ready || !config.siteKey || config.build!=='intake-github-1') throw Error();
      widget=turnstile.render('#intake-verification',{sitekey:config.siteKey,action:'intake',language:'ko',size:'flexible',
        callback:value=>{token=value;if(!completed&&!busy)button.disabled=false;if(!completed&&!busy)display(submissionError ? submissionError+'\n보안 확인이 완료되었습니다. 다시 접수할 수 있습니다.' : '보안 확인이 완료되었습니다.');},
        'expired-callback':()=>{token='';button.disabled=true;display('보안 확인을 다시 진행해 주세요.');},
        'error-callback':()=>{token='';button.disabled=true;display('보안 확인을 불러오지 못했습니다. 새로고침하거나 전화로 문의해 주세요.');}
      });
    } catch {display('온라인 접수에 연결할 수 없습니다. 잠시 후 새로고침하거나 전화로 문의해 주세요.');}
  };
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||completed||!form.reportValidity())return;
    if(!token){display('보안 확인을 완료해 주세요.');return;}
    const values=Object.fromEntries(new FormData(form));
    values.consent=form.elements.consent.checked;
    values.requestId=requestId;values.token=token;
    busy=true;button.disabled=true;button.textContent='접수 중…';display('접수 내용을 저장하고 있습니다. 화면을 닫지 말아 주세요.');
    try {
      const res=await fetch('https://saeonnuri-realestate.pages.dev/api/intake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
      const data=await res.json();
      if(!res.ok||!data.ok)throw Error(data.error||'접수 결과를 확인하지 못했습니다. 같은 화면에서 다시 시도해 주세요.');
      completed=true;button.textContent='접수 완료';
      const sms=data.customerSms==='accepted'?'확인 문자 발송을 요청했습니다.':'확인 문자가 지연되거나 발송되지 않을 수 있습니다. 접수는 저장되었으니 다시 제출하지 않으셔도 됩니다.';
      display(data.message+'\n접수번호: '+data.receipt+'\n'+sms);
      status.focus();
      for(const control of form.querySelectorAll('input,select,textarea'))control.disabled=true;
    } catch(e) {
      submissionError=e.message || '접수 결과를 확인하지 못했습니다.';
      display(e.message || '접수 결과를 확인하지 못했습니다. 같은 화면에서 다시 시도해 주세요.');
      token='';if(widget!==undefined)turnstile.reset(widget);
      button.textContent='접수하기';
    } finally {busy=false;button.disabled=completed||!token;}
  });
  const script=document.createElement('script');
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?onload=intakeTurnstileReady&render=explicit';
  script.async=true;script.defer=true;
  script.onerror=()=>display('보안 확인을 불러올 수 없습니다. 새로고침하거나 전화로 문의해 주세요.');
  document.head.append(script);
})();
