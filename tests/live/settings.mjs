// Live requests are never executed by npm test, test:all or CI.
export const consent=process.env.STUDYMATE_LIVE_CONFIRM==='I_ACCEPT_LIVE_REQUESTS';
export function deployment(){
 if(!consent)throw Error('Explicit live-request consent required. See tests/README.md.');
 const u=new URL(process.env.STUDYMATE_LIVE_URL||'https://studymate-ai-ghq4.netlify.app');
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash||
    !/^(?:deploy-preview-\d+--)?studymate-ai-ghq4\.netlify\.app$/.test(u.hostname))throw Error('Use the HTTPS StudyMate production or deploy-preview origin only.');
 return u.origin;
}
export function credentials(){
 if(process.env.STUDYMATE_DEDICATED_TEST_ACCOUNT!=='YES')throw Error('Confirm that the account is a dedicated verified synthetic test user.');
 const email=process.env.STUDYMATE_TEST_EMAIL,password=process.env.STUDYMATE_TEST_PASSWORD;
 if(!email||!password)throw Error('Provide dedicated-account credentials via environment variables, never in Git.');
 return {email,password};
}
