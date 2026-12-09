function renderSummaryMarkup(out,text){
 const inline=(parent,value)=>{
  const pattern=/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^\n$]+?\$|`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g;
  let last=0;for(const m of value.matchAll(pattern)){parent.append(document.createTextNode(value.slice(last,m.index)));const v=m[0];if(v.startsWith('**')||v.startsWith('__')||v.startsWith('*')){parent.append(document.createTextNode(v.slice(v.startsWith('**')||v.startsWith('__')?2:1,v.startsWith('**')||v.startsWith('__')?-2:-1)))}else if(v.charCodeAt(0)===96){const n=document.createElement('code');n.textContent=v.slice(1,-1);parent.append(n)}else parent.append(document.createTextNode(v));last=m.index+v.length}parent.append(document.createTextNode(value.slice(last)));
 };
 out.replaceChildren();let list=null;let math=null;
 for(const line of String(text).split(/\r?\n/)){
  if(math){math.textContent+='\n'+line;if(line.includes(math.dataset.end))math=null;continue}
  const trimmed=line.trim();if(!trimmed){list=null;continue}
  if((trimmed.startsWith('$$')&&!trimmed.slice(2).includes('$$'))||(trimmed.startsWith('\\[')&&!trimmed.includes('\\]'))){math=document.createElement('div');math.dataset.end=trimmed.startsWith('$$')?'$$':'\\]';math.textContent=line;out.append(math);list=null;continue}
  const explicit=trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
  const plainTitle=/^(?:סיכום (?:המאמר|לימודי|החומר)|תקציר המאמר)\s*[:：]/u.test(trimmed);
  const plainSection=trimmed.length<=100&&/^(?:\d+[.)]\s*)?(?:מבוא|רקע|הקדמה|מטרות|מטרת|הגדרת|שיטת|שיטות|מתודולוגיה|ממצאים|תוצאות|דיון|מסקנות|סיכום|מגבלות|תרומת|נקודות|המלצות|דוגמאות|מושגים|השלכות|עיקרי)(?:\s|$|:)/u.test(trimmed)&&!/[.!?]$/.test(trimmed);
  const heading=explicit||(plainTitle?['','#',trimmed]:plainSection?['','##',trimmed]:null);
  const bullet=trimmed.match(/^([-+*]|\d+[.)])\s+(.+)$/);
  if(heading){list=null;const el=document.createElement('h'+Math.min(heading[1].length+1,6));inline(el,heading[2]);out.append(el)}
  else if(bullet){const tag=/^\d/.test(bullet[1])?'OL':'UL';if(!list||list.tagName!==tag){list=document.createElement(tag.toLowerCase());out.append(list)}const el=document.createElement('li');inline(el,bullet[2]);list.append(el)}
  else{list=null;const el=document.createElement('p');inline(el,trimmed);out.append(el)}
 }
}
const summaryStyle=document.createElement('style');
summaryStyle.textContent='#summaryOutput.summarytext{direction:rtl;text-align:right;white-space:normal;overflow-wrap:anywhere}#summaryOutput h2,#summaryOutput h3,#summaryOutput h4,#summaryOutput h5,#summaryOutput h6{font-weight:800!important;text-decoration:underline!important;text-underline-offset:5px;margin:1.3em 0 .6em;line-height:1.5}#summaryOutput h2{font-size:1.45em}#summaryOutput h3{font-size:1.22em}#summaryOutput p{margin:.65em 0;line-height:1.9}#summaryOutput strong{font-weight:800}#summaryOutput ul,#summaryOutput ol{padding-inline-start:1.6em;margin:.6em 0}#summaryOutput code{direction:ltr;unicode-bidi:isolate}';
document.head.append(summaryStyle);
function summary(text,readable=true){stopSpeech();speechText=readable?text:'';$('#speechControls').classList.toggle('hidden',!speechText.trim());$('#summaryExportControls').classList.toggle('hidden',!speechText.trim());$('#speechPlay').disabled=!speechText||!speechSupported;const out=$('#summaryOutput');out.className='summarytext';if(readable)renderSummaryMarkup(out,text);else out.textContent=text;out.scrollTop=0;out.tabIndex=0;out.setAttribute('aria-label','תוכן הסיכום')}
$('#generateSummary').onclick=run(async()=>{const id=$('#summarySelect').value;if(!id)return;summary('יוצר סיכום...',false);try{const length=$('#summaryLength').value;const result=await stagedGeneration('summary',{id,length},(done,total)=>generationProgress($('#summaryOutput'),done,total));activeSummaryVariant=length;summary(result.summary);await refresh()}catch(e){summary(e.message,false)}});
