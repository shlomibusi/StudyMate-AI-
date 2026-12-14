function identityError(e){if(e instanceof ReferenceError||e?.name==='MissingIdentityError')return 'שירות האימות אינו זמין. יש לבדוק באתר Netlify שפורסם.';const status=e?.status||e?.statusCode;console.warn('Identity operation failed',e?.name,status);if(status===429)return 'בוצעו יותר מדי בקשות. נסה שוב מאוחר יותר.';if(e?.status===429)return 'בוצעו יותר מדי בקשות. נסה שוב מאוחר יותר.';return /[\u0590-\u05ff]/.test(e?.message||'')?e.message:'הפעולה נכשלה. בדוק את הפרטים או בקש קישור חדש.';}
async function refresh(){({docs,scores,quizzes}=await api('list'));render()}
let explicitLogin=false;
async function enter(user){if(!explicitLogin)return;$('#account').textContent=user.email;await refresh();$('#auth').classList.add('hidden');$('#workspace').classList.remove('hidden');go(routePage(),'replace')}
let authBusy=false;
function showAuth(register,message=''){
 $('#recoverForm').classList.add('hidden');$('#resetForm').classList.add('hidden');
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
  let d;
  if(registering){await StudyIdentity.signup(email.trim().toLowerCase(),password);}
  else {await StudyIdentity.login(email.trim().toLowerCase(),password);try{d=await api('login',{email,password})}catch(e){await StudyIdentity.logout().catch(()=>{});throw e}}
  if(registering){$('#email').value=email;showAuth(false,'ההרשמה בוצעה! יש לאמת את כתובת הדוא״ל באמצעות הקישור שנשלח אליך לפני ההתחברות.')}
  else{$('#password').value='';await enter(d.user)}
 }catch(e){if(!registering)explicitLogin=false;$('#authStatus').textContent=identityError(e)}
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
$('#logout').onclick=run(async()=>{stopSpeech();await api('logout',{});try{await StudyIdentity.logout()}finally{location.replace('/')}});

let recoveryToken='';
function recoveryView(reset){
 for(const id of ['authForm','registerForm','recoverForm','resetForm'])$('#'+id).classList.toggle('hidden',id!==(reset?'resetForm':'recoverForm'));
 $('#authTitle').textContent=reset?'StudyMate AI – סיסמה חדשה':'StudyMate AI – איפוס סיסמה';
 $('#authStatus').textContent='';
}
$('#forgotPassword').onclick=()=>{if(authBusy)return;$('#recoverEmail').value=$('#email').value;recoveryView(false)};
$('#recoverBack').onclick=()=>{if(!authBusy)showAuth(false)};
$('#resetBack').onclick=()=>{if(!authBusy){recoveryToken='';showAuth(false)}};
async function recoveryAction(form,fn){
 if(authBusy)return;authBusy=true;
 const controls=[...form.querySelectorAll('input,button')];controls.forEach(c=>c.disabled=true);
 try{await fn()}catch(e){$('#authStatus').textContent=identityError(e)}finally{authBusy=false;controls.forEach(c=>c.disabled=false)}
}
$('#recoverForm').onsubmit=e=>{e.preventDefault();recoveryAction(e.currentTarget,async()=>{
 await StudyIdentity.requestPasswordRecovery($('#recoverEmail').value.trim().toLowerCase());
 showAuth(false,'אם החשבון קיים, יישלח אליו קישור לאיפוס סיסמה.');
})};
$('#resetForm').onsubmit=e=>{e.preventDefault();recoveryAction(e.currentTarget,async()=>{
 const password=$('#resetPassword').value;
 if(password!==$('#resetConfirm').value)throw Error('הסיסמאות אינן תואמות');
 if(!recoveryToken)throw Error('קישור איפוס חסר');await StudyIdentity.recoverPassword(recoveryToken,password);await StudyIdentity.logout().catch(()=>{});
 recoveryToken='';$('#resetPassword').value='';$('#resetConfirm').value='';
 showAuth(false,'הסיסמה עודכנה. ניתן להתחבר עם הסיסמה החדשה.');
})};
async function identityCallback(){
 const params=new URLSearchParams(location.hash.slice(1));
 const confirmation=params.get('confirmation_token'),recovery=params.get('recovery_token');
 if(!confirmation&&!recovery)return;
 history.replaceState(null,'',location.pathname+location.search);
 if(recovery){recoveryToken=recovery;recoveryView(true);return}
 authBusy=true;
 try{await StudyIdentity.confirmEmail(confirmation);await StudyIdentity.logout().catch(()=>{});showAuth(false,'כתובת הדוא״ל אומתה בהצלחה. ניתן להתחבר.')}
 catch(e){showAuth(false,identityError(e))}finally{authBusy=false}
}
identityCallback();
