async function refresh(){({docs,scores,quizzes}=await api('list'));render()}
let explicitLogin=false;
async function enter(user){if(!explicitLogin)return;$('#account').textContent=user.email;await refresh();$('#auth').classList.add('hidden');$('#workspace').classList.remove('hidden');go(routePage(),'replace')}
let authBusy=false;
function showAuth(register,message=''){
 $('#authForm').classList.toggle('hidden',register);
 $('#registerForm').classList.toggle('hidden',!register);
 $('#authTitle').textContent=register?'StudyMate AI – הרשמה':'StudyMate AI – התחברות';
 $('#password').value='';$('#registerPassword').value='';$('#confirmPassword').value='';
 $('#authStatus').textContent=message;
 (register?$('#registerEmail'):$('#email')).focus();
}
async function auth(action){
 if(authBusy||(action==='login'&&!explicitLogin))return;
 const registering=action==='register',email=(registering?$('#registerEmail'):$('#email')).value,password=(registering?$('#registerPassword'):$('#password')).value;
 if(registering&&password!==$('#confirmPassword').value){$('#authStatus').textContent='הסיסמאות אינן תואמות';return}
 authBusy=true;
 const button=registering?$('#registerSubmit'):$('#loginSubmit'),label=button.textContent;
 const controls=[...$('#auth').querySelectorAll('input,button')];
 controls.forEach(c=>c.disabled=true);button.textContent=registering?'מבצע הרשמה...':'מתחבר...';$('#authStatus').textContent='';
 try{
  const d=await api(action,{email,password});
  if(registering){$('#email').value=email;showAuth(false,'ההרשמה בוצעה! יש לאמת את כתובת הדוא״ל באמצעות הקישור שנשלח אליך לפני ההתחברות.')}
  else{$('#password').value='';await enter(d.user)}
 }catch(e){if(!registering)explicitLogin=false;$('#authStatus').textContent=e.message}
 finally{authBusy=false;controls.forEach(c=>c.disabled=false);button.textContent=label}
}
$('#authForm').onsubmit=e=>{e.preventDefault()};
$('#loginSubmit').onclick=e=>{if(!e.isTrusted||authBusy||!$('#authForm').reportValidity())return;explicitLogin=true;auth('login')};
function resetLoginView(){explicitLogin=false;$('#workspace').classList.add('hidden');$('#auth').classList.remove('hidden');$('#account').textContent='';$('#password').value='';}
resetLoginView();
window.addEventListener('pageshow',e=>{if(e.persisted)resetLoginView()});
$('#registerForm').onsubmit=e=>{e.preventDefault();auth('register')};
$('#register').onclick=()=>{if(!authBusy){$('#registerEmail').value=$('#email').value;showAuth(true)}};
$('#showLogin').onclick=()=>{if(!authBusy){$('#email').value=$('#registerEmail').value;showAuth(false)}};
$('#logout').onclick=run(async()=>{stopSpeech();await api('logout',{});location.replace('/')});
