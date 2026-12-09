
document.addEventListener('DOMContentLoaded',()=>{
 if(typeof window.renderMathInElement!=='function'){console.warn('KaTeX unavailable');return;}
 const selectors='#summaryOutput,#quizArea,#stOpenArea,#stHistory .chat-bubble.assistant,#examDetail';
 const options={delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false,strict:'ignore',ignoredTags:['script','noscript','style','textarea','pre','code','option','input'],ignoredClasses:['katex','katex-display']};
 let queued=false;
 const observer=new MutationObserver(schedule);
 function render(){queued=false;observer.disconnect();try{document.querySelectorAll(selectors).forEach(el=>{try{window.renderMathInElement(el,options)}catch(e){console.warn('Math rendering failed')}})}finally{observer.observe(document.body,{childList:true,subtree:true,characterData:true})}}
 function schedule(){if(!queued){queued=true;requestAnimationFrame(render)}}
 render();
});
