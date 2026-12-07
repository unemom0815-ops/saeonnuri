const photos = [
  {f:'photo-06.webp',t:'거실 전경'},
  {f:'photo-05.webp',t:'거실 전경'},
  {f:'photo-01.webp',t:'거실 · 현관 방향'},
  {f:'photo-09.webp',t:'현관 · 거실'},
  {f:'photo-12.webp',t:'방과 거실'},
  {f:'photo-11.webp',t:'주방 · 방'},
  {f:'photo-18.webp',t:'주방'},
  {f:'photo-22.webp',t:'주방'},
  {f:'photo-21.webp',t:'싱크볼 · 수전'},
  {f:'photo-04.webp',t:'방'},
  {f:'photo-08.webp',t:'방'},
  {f:'photo-19.webp',t:'방'},
  {f:'photo-20.webp',t:'방 · 방문'},
  {f:'photo-02.webp',t:'욕실'},
  {f:'photo-03.webp',t:'욕실'},
  {f:'photo-14.webp',t:'욕실'},
  {f:'photo-15.webp',t:'욕실'},
  {f:'photo-13.webp',t:'현관'},
  {f:'photo-16.webp',t:'현관 수납'},
  {f:'photo-17.webp',t:'시스템에어컨'},
  {f:'photo-07.webp',t:'주방 전경'},
  {f:'photo-10.webp',t:'주방 · 방'},
  {f:'photo-23.webp',t:'창밖 전경'}
];
const gallery = document.getElementById('gallery');
photos.forEach((p,i)=>{
  const b=document.createElement('button');
  b.type='button';
  b.innerHTML=`<img src="../../assets/hoseotown/images/${p.f}" loading="lazy" alt="호서타운 304호 ${p.t}"><span class="tag">${p.t}</span>`;
  b.addEventListener('click',()=>openLb(i)); gallery.appendChild(b);
});
const lb=document.getElementById('lightbox'), lbImg=document.getElementById('lbImg'), cap=document.getElementById('lbCaption'); let current=0;
function openLb(i){current=i;lbImg.src='../../assets/hoseotown/images/'+photos[i].f;cap.textContent=`${i+1} / ${photos.length} · ${photos[i].t}`;lb.classList.add('open');lb.setAttribute('aria-hidden','false');document.body.style.overflow='hidden'}
function closeLb(){lb.classList.remove('open');lb.setAttribute('aria-hidden','true');document.body.style.overflow=''}
function move(n){current=(current+n+photos.length)%photos.length;openLb(current)}
document.querySelector('.lb-close').onclick=closeLb;document.querySelector('.lb-prev').onclick=()=>move(-1);document.querySelector('.lb-next').onclick=()=>move(1);lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});document.addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')closeLb();if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)});
const copyText=`양산 북부동 호서타운 매매 / 8,500만원 / 전체 리모델링 / 공실\n\n안녕하세요. 양산 북부동 호서타운 304호 매도 요청드립니다. 매수 손님 계시면 적극적인 브리핑 부탁드립니다.\n\n1. 핵심 정보\n1) 소재지 : 경남 양산시 북부동 호서타운 304호\n2) 매도가 : 8,500만원\n3) 전용면적 : 43.47㎡\n4) 공급면적 : 55.01㎡\n5) 층수 : 3층 / 총 7층\n6) 구조 : 쓰리룸 / 욕실 1개\n7) 방향 : 정남향\n8) 입주 : 현재 공실 / 즉시입주 가능\n9) 사용승인 : 2012년 (제공정보 기준)\n10) 난방 : 도시가스\n11) 관리비 : 약 5만원 (제공정보 기준)\n12) 주차 가능 / 엘리베이터 있음\n\n2. 특징\n- 전체 리모델링\n- 시스템에어컨 설치\n- 현재 공실 / 즉시입주 가능\n\n3. 문의\n055-374-8953~4\n\n현재 공실이라 일정 협의 후 편하게 보실 수 있습니다.\n세부 조건과 현장 상태는 계약 전 확인해 주세요.`;
const toast=document.getElementById('toast');
async function copyInfo(){try{await navigator.clipboard.writeText(copyText)}catch(e){const ta=document.createElement('textarea');ta.value=copyText;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove()}toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1800)}
document.querySelectorAll('[data-copy]').forEach(x=>x.addEventListener('click',copyInfo));
