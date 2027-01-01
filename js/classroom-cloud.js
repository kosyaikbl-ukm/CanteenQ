import {importReport, teacherSummary} from './teacher.js';
const URL='https://xwrnqsmclskmucekkzvw.supabase.co';
const KEY='sb_publishable_qoSuV0XBY7We5B73UwGUxA_bPBpUMsy';
let session=null, role=null, enrollment=null, refreshing=null;
const rest='/rest/v1/';
const eq=(s)=>'eq.'+s;
const q=(table,params)=>rest+table+'?'+new URLSearchParams(params);
function internalEmail(classCode,studentCode){return `${classCode.toLowerCase()}.${studentCode.toLowerCase()}@students.canteenquest.example.com`;}
async function request(path,{method='GET',body,token,prefer}={}){
  const headers={apikey:KEY,Accept:'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  const r=await fetch(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error'});
  const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{throw Error('Unexpected cloud response');}
  if(!r.ok)throw Error(data?.message||data?.msg||data?.error_description||(typeof data?.error==='string'?data.error:'')||'Cloud request failed ('+r.status+')');
  return data;
}
function saveAuth(data){if(!data?.access_token||!data?.refresh_token||!data?.user?.id)throw Error('Sign-in response incomplete');session={access:data.access_token,refresh:data.refresh_token,uid:data.user.id,expires:Date.now()+Number(data.expires_in||3600)*1000};}
async function signIn(email,password){if(session)throw Error('Sign out of the current classroom account first'); if(!email.trim()||!password)throw Error('Enter your assigned login details');saveAuth(await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:email.trim(),password}}));}
async function token(){if(!session)throw Error('Sign in first');if(Date.now()+30000>=session.expires){if(!refreshing){refreshing=(async()=>{try{saveAuth(await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh}}));}catch{session=null;role=null;enrollment=null;throw Error('Session expired. Reload and sign in again.');}finally{refreshing=null;}})();}await refreshing;}return session.access;}
async function api(path,opts={}){return request(path,{...opts,token:await token()});}
async function logout(){try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST',token:session.access});}catch{/* always remove local credentials */}finally{session=null;role=null;enrollment=null;}}
function requireRole(expected){if(role!==expected||!session)throw Error('Sign in as '+expected+' first');}
async function ownClass(code){const rows=await api(q('cq_classes',{select:'id,class_name,class_code',teacher_id:eq(session.uid),class_code:eq(code)}));if(rows.length!==1)throw Error('Classroom access denied');return rows[0];}
async function getClasses(){const c=await api(q('cq_classes',{select:'id,class_name,class_code',teacher_id:eq(session.uid),order:'class_name.asc'}));return await Promise.all(c.map(async x=>({name:x.class_name,code:x.class_code,students:(await api(q('cq_students',{select:'student_code',class_id:eq(x.id),order:'student_code.asc'}))).map(s=>s.student_code)})));}
export async function classroomAPI(action,b={}){
  if(action==='status')return {available:true,teacher:null};
  if(action==='login'||action==='join'){
    const isTeacher=action==='login';
    let studentCode='',classCode='';
    if(isTeacher){await signIn(b.user,b.password);}
    else{
      studentCode=String(b.student??'').trim().toUpperCase();
      classCode=String(b.code??'').trim().toUpperCase();
      const pin=String(b.key??'').trim();
      if(!/^[A-Z0-9_-]{1,24}$/.test(studentCode)||!/^[A-Z0-9]{1,10}$/.test(classCode)||!/^\d{12}$/.test(pin))throw Error('Enter your assigned student ID, class code and 12-digit PIN.');
      try{await signIn(internalEmail(classCode,studentCode),pin);}catch(e){if(session)await logout();throw Error('Unable to sign in. Check your student ID, class code and PIN, or ask your teacher.');}
    }
    try{
      if(isTeacher){const t=await api(q('cq_teachers',{select:'display_name',id:eq(session.uid)}));if(t.length!==1)throw Error('This account is not an authorised teacher');role='teacher';return {who:t[0].display_name};}
      const s=await api(q('cq_students',{select:'id,student_code,class_id',auth_user_id:eq(session.uid)}));if(s.length!==1||s[0].student_code!==studentCode)throw Error('Student ID does not match your enrolment');
      const c=await api(q('cq_classes',{select:'id,class_code,class_name',id:eq(s[0].class_id)}));if(c.length!==1||c[0].class_code!==classCode)throw Error('Class code does not match your enrolment');
      enrollment={...s[0],...{class_name:c[0].class_name,code:c[0].class_code}};role='student';return {who:s[0].student_code,code:c[0].class_code};
    }catch(e){await logout();throw e;}
  }
  if(action==='logout'||action==='student-logout'){await logout();return {ok:true};}
  if(action==='submit'){
    requireRole('student');if(b.student!==enrollment.student_code)throw Error('Wrong student profile');
    const clean=importReport(b,enrollment.class_name),summary=teacherSummary(clean);
    if(!clean.levels.some(l=>l.sessions.some(s=>s.attempts.length)))throw Error('Complete at least one response first');
    if(JSON.stringify(b).length>1000000)throw Error('Report too large; export a copy instead');
    await api(q('cq_reports',{on_conflict:'student_id'}),{method:'POST',prefer:'resolution=merge-duplicates,missing=default,return=minimal',body:{student_id:enrollment.id,total_score:Math.round(summary.final*100)/100,completed_levels:summary.latest.filter((s,i)=>s?.final.count===[4,5,6][i]).length,report_data:b}});
    return {ok:true};
  }
  requireRole('teacher');
  if(action==='classes')return {classes:await getClasses()};
  if(action==='create'){
    if(typeof b.name!=='string'||!b.name.trim()||b.name.length>60)throw Error('Enter a class name up to 60 characters');
    const code=Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
    await api(rest+'cq_classes',{method:'POST',prefer:'return=minimal',body:{teacher_id:session.uid,class_name:b.name.trim(),class_code:code}});return {code};
  }
  if(action==='register-students'){
    const classCode=String(b.code??'').trim().toUpperCase();
    if(!/^[A-Z0-9]{1,10}$/.test(classCode)||!Array.isArray(b.students)||b.students.length<1||b.students.length>30||!b.students.every(v=>typeof v==='string'))throw Error('Enter a class code and 1–30 student IDs.');
    const codes=b.students.map(v=>v.trim().toUpperCase());
    if(codes.some(v=>!/^[A-Z0-9_-]{1,24}$/.test(v))||new Set(codes).size!==codes.length)throw Error('Use unique student IDs with letters, numbers, hyphens or underscores only.');
    const result=await api('/functions/v1/cq-register-students',{method:'POST',body:{class_code:classCode,student_codes:codes}});
    if(!result||!Array.isArray(result.results)||result.class_code!==classCode)throw Error('Unexpected registration response. Check enrolled students before trying again.');
    return result;
  }
  if(action==='reports'){
    const c=await ownClass(b.code);const students=await api(q('cq_students',{select:'id,student_code',class_id:eq(c.id)}));const rows=[];let invalid=0;
    for(const s of students){const r=await api(q('cq_reports',{select:'report_data,submitted_at',student_id:eq(s.id)}));for(const x of r){try{if(x.report_data.student!==s.student_code)throw Error('Student mismatch');rows.push({received:x.submitted_at,report:importReport(x.report_data,c.class_name)});}catch{invalid++;}}}
    return {rows,invalid};
  }
  throw Error('This action requires a Supabase administrator during the pilot.');
}
