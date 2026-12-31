<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/auth.php';
require_once __DIR__.'/request_service.php';
require_once __DIR__.'/create_service.php';
require_once __DIR__.'/institution_routes.php';
require_once __DIR__.'/hospital_service.php';
require_once __DIR__.'/health_service.php';
require_once __DIR__.'/admin_service.php';
require_once __DIR__.'/../../includes/chat.php';
require_once __DIR__.'/location_service.php';
require_once __DIR__.'/../../includes/donor_map.php';
require_once __DIR__.'/../../includes/report_data.php';
require_once __DIR__.'/../../includes/hospital_review.php';
require_once __DIR__.'/../../includes/clubs.php';
require_once __DIR__.'/../../includes/prescriptions.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function respond(array $body, int $status=200): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}
set_exception_handler(function(Throwable $error): void {
    error_log('API: '.$error->getMessage());
    respond(['error'=>'The service is temporarily unavailable.'],503);
});
$action=(string)($_GET['action']??'session');
$method=$_SERVER['REQUEST_METHOD'];
$routes=['session'=>'GET','login'=>'POST','logout'=>'POST','me'=>'GET','donors'=>'GET','requests'=>'GET','request'=>'GET','respond'=>'POST','options'=>'GET','create'=>'POST'];
$routes+=['notifications'=>'GET','read_notifications'=>'POST','history'=>'GET'];
$routes+=['personal_overview'=>'GET'];
$routes+=['institutions'=>'GET','public_directory'=>'GET','affiliations'=>'GET','directory_consent'=>'POST','institution_join'=>'POST','institution_members'=>'GET','institution_review'=>'POST','institution_create'=>'POST','institution_admin_assign'=>'POST','locations'=>'GET'];
$routes+=['institution_registry'=>'GET','institution_status'=>'POST'];
$routes+=['institution_clubs'=>'GET','institution_club_link'=>'POST','club_choices'=>'GET'];
$routes+=['contact_preferences'=>'GET','contact_consent'=>'POST'];
$routes+=['hospital_dashboard'=>'GET','stock'=>'GET','donations'=>'GET','donation_update'=>'POST','reservations'=>'GET','reservation_update'=>'POST'];
$routes+=['prescriptions'=>'GET','prescription_review'=>'POST'];
$routes+=['stock_update'=>'POST','stock_thresholds'=>'POST'];
$routes+=['health'=>'GET','health_update'=>'POST'];
$routes+=['health_upload'=>'POST'];
$routes+=['community'=>'GET','community_action'=>'POST'];
$routes+=['admin_overview'=>'GET','admin_accounts'=>'GET','admin_account_update'=>'POST'];
$routes+=['hospital_applications'=>'GET','hospital_application_review'=>'POST'];
$routes+=['reports'=>'GET'];
$routes+=['nearby_donors'=>'GET'];
$routes+=['map_location'=>'GET','map_location_update'=>'POST'];
$routes+=['chats'=>'GET','chat'=>'GET','chat_open'=>'POST','chat_send'=>'POST','chat_moderate'=>'POST','chat_report'=>'POST','chat_reports'=>'GET','chat_report_resolve'=>'POST'];
if(!isset($routes[$action])) respond(['error'=>'Endpoint not found.'],404);
if($method!==$routes[$action]) { header('Allow: '.$routes[$action]);respond(['error'=>'Method not allowed.'],405); }
if($action==='session') respond(['csrf_token'=>csrf_token(),'qa_preview'=>getenv('BLOODBRIDGE_QA_PREVIEW')==='1']);
if($action==='locations')respond(['data'=>bangladesh_location_hierarchy()]);
if($action==='institutions')respond(['data'=>bb_all(db(),"SELECT id,name,kind FROM institutions WHERE status='Active' ORDER BY name")]);
if($action==='public_directory') {
    try {$location=address_input($_GET,true);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
    $group=(string)($_GET['blood_group']??'');$term=trim((string)($_GET['locality']??''));$institution=(int)($_GET['institution_id']??0);
    if(($group!==''&&!in_array($group,valid_blood_groups(),true))||strlen($term)>100)respond(['error'=>'Invalid blood group or area search.'],422);
    $page=max(1,min(10000,(int)($_GET['page']??1)));$offset=($page-1)*20;$days=(int)app_setting('donation_interval_days',120);
    $where="p.is_public=1 AND u.account_status='Active' AND u.donor_enabled=1 AND u.role IN ('donor','seeker') AND LOCATE(?,u.location)>0 AND LOCATE(?,u.location)>0";$args=[$location,$term];
    if($group!==''){$where.=' AND u.blood_group=?';$args[]=$group;}
    if($institution){$where.=" AND EXISTS(SELECT 1 FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=u.id AND m.institution_id=? AND m.status='Approved' AND i.status='Active')";$args[]=$institution;}
    if(($_GET['available']??'1')==='1')$where.=" AND u.is_available=1 AND u.screening_status='Eligible' AND (u.last_donation_date IS NULL OR DATE_ADD(u.last_donation_date,INTERVAL $days DAY)<=CURDATE()) AND NOT EXISTS(SELECT 1 FROM blood_requests b WHERE b.accepted_by=u.id AND b.status='Accepted') AND NOT EXISTS(SELECT 1 FROM direct_donations d WHERE d.donor_id=u.id AND d.status IN ('Pending','Screened'))";
    $rows=bb_all(db(),"SELECT u.id,u.full_name AS name,u.blood_group,u.location,u.is_available,u.screening_status,u.last_donation_date,u.phone,p.contact_public,p.whatsapp_enabled FROM users u JOIN directory_preferences p ON p.user_id=u.id WHERE $where ORDER BY u.id DESC LIMIT 21 OFFSET $offset",$args);
    $data=[];foreach(array_slice($rows,0,20) as $r){$data[]=['id'=>(int)$r['id'],'name'=>$r['name'],'blood_group'=>$r['blood_group'],'location'=>$r['location'],'status'=>donor_effective_status($r),'affiliations'=>bb_all(db(),"SELECT i.name,m.member_role FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=? AND m.status='Approved' AND i.status='Active'",[$r['id']])];}
    foreach($data as $key=>&$entry){$r=$rows[$key];$entry['contact']=directory_contact($r['phone'],(bool)$r['contact_public'],(bool)$r['whatsapp_enabled']);}unset($entry);
    respond(['data'=>$data,'page'=>$page,'has_more'=>count($rows)>20]);
}
if($method==='POST') {
    if(!hash_equals(csrf_token(),(string)($_SERVER['HTTP_X_CSRF_TOKEN']??''))) respond(['error'=>'Invalid session token. Reload and try again.'],419);
    try { $input=in_array($action,['create','health_upload'],true)?$_POST:json_decode(file_get_contents('php://input'),true,32,JSON_THROW_ON_ERROR); }
    catch(JsonException $error) { respond(['error'=>'Invalid JSON body.'],400); }
    if(!is_array($input)) respond(['error'=>'A JSON object is required.'],400);
}
if($action==='login') {
    if(!is_string($input['email']??null)||!is_string($input['password']??null)) respond(['error'=>'Email and password are required.'],422);
    $portal=$input['portal']??'personal';
    if(!in_array($portal,['personal','university','hospital'],true)) respond(['error'=>'Invalid portal.'],422);
    $result=attempt_login($input['email'],$input['password'],$portal==='hospital'?'hospital':null);
    if(!$result['success']) respond(['error'=>$result['error']],401);
    if($portal==='university'){
        $membership=bb_one(db(),"SELECT m.id FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=? AND m.status='Approved' AND i.status='Active' LIMIT 1",[$result['user']['id']]);
        if(!$membership){unset($_SESSION['user']);session_regenerate_id(true);respond(['code'=>'university_membership_pending','error'=>'University access is pending approval. Your university administrator must verify your student membership.','csrf_token'=>csrf_token()],403);}
    }
}
if(!logged_in()) respond(['error'=>'Sign in to continue.'],401);
if(time()-(int)($_SESSION['last_activity']??0)>app_setting('session_timeout_minutes',30)*60) {
    unset($_SESSION['user']);session_regenerate_id(true);respond(['error'=>'Your session expired. Sign in again.'],401);
}
refresh_session_user();
$user=current_user();
if(!$user || $user['account_status']!=='Active' || !$user['email_verified'] || !$user['phone_verified']) {
    unset($_SESSION['user']);respond(['error'=>'Account is unavailable.'],403);
}
if($user['role']==='hospital' && !bb_one(db(),"SELECT id FROM hospitals WHERE id=? AND status='Verified'",[$user['hospital_id']])) {
    unset($_SESSION['user']);respond(['error'=>'Hospital access is unavailable.'],403);
}
$_SESSION['last_activity']=time();
if(in_array($action,['chats','chat','chat_open','chat_send','chat_moderate','chat_report','chat_reports','chat_report_resolve'],true)){
 try{
  if($action==='chat_open'&&($input['kind']??'')==='community')respond(['id'=>chat_community(db(),$user)]);
  if($action==='chat_open'){$id=filter_var($input['request_id']??0,FILTER_VALIDATE_INT);if($id===false||$id<0)respond(['error'=>'Invalid request.'],422);respond(['id'=>chat_open(db(),$user,$id)]);}
  if($action==='chat_send'){$id=filter_var($input['thread_id']??0,FILTER_VALIDATE_INT);if(!$id||!is_string($input['body']??null))respond(['error'=>'Invalid message.'],422);chat_send(db(),$user,$id,$input['body']);respond(['success'=>true]);}
  if($action==='chat_reports')respond(['data'=>chat_reports(db(),$user)]);
  if(in_array($action,['chat_report','chat_report_resolve'],true)){$id=filter_var($input['id']??0,FILTER_VALIDATE_INT);if(!$id||!is_string($input['reason']??null))respond(['error'=>'Valid report and reason required.'],422);if($action==='chat_report')chat_report(db(),$user,$id,$input['reason']);else chat_report_resolve(db(),$user,$id,$input['reason']);respond(['success'=>true]);}
  if($action==='chat_moderate'){$id=filter_var($input['message_id']??0,FILTER_VALIDATE_INT);if(!$id||!is_bool($input['hidden']??null)||!is_string($input['reason']??null))respond(['error'=>'Valid message, decision and reason required.'],422);chat_moderate(db(),$user,$id,$input['hidden'],$input['reason']);respond(['success'=>true]);}
  if($action==='chat'){$id=filter_var($_GET['id']??0,FILTER_VALIDATE_INT);if(!$id)respond(['error'=>'Choose a conversation.'],422);$before=filter_var($_GET['before']??0,FILTER_VALIDATE_INT);if($before===false||$before<0)respond(['error'=>'Invalid history cursor.'],422);respond(chat_read(db(),$user,$id,$before));}
  $scope=$user['role']==='admin'?'1=1':'(t.owner_id=? OR (t.request_id IS NOT NULL AND b.accepted_by=?))';$args=$user['role']==='admin'?[]:[$user['id'],$user['id']];
  respond(['data'=>bb_all(db(),"SELECT t.id,t.request_id,u.full_name AS owner FROM chat_threads t JOIN users u ON u.id=t.owner_id LEFT JOIN blood_requests b ON b.id=t.request_id WHERE ($scope) AND NOT EXISTS(SELECT 1 FROM chat_rooms r WHERE r.thread_id=t.id) ORDER BY COALESCE((SELECT MAX(m.id) FROM chat_messages m WHERE m.thread_id=t.id),0) DESC,t.id DESC LIMIT 50",$args),'community_id'=>(int)(bb_one(db(),"SELECT thread_id FROM chat_rooms WHERE slug='community'")['thread_id']??0),'requests'=>bb_all(db(),'SELECT id,blood_group FROM blood_requests WHERE accepted_by IS NOT NULL AND (seeker_id=? OR accepted_by=?) ORDER BY id DESC LIMIT 100',[$user['id'],$user['id']])]);
 }catch(DomainException $error){respond(['error'=>$error->getMessage()],403);}
}
if(in_array($action,['map_location','map_location_update'],true)){
    if(!personal_account($user))respond(['error'=>'Personal account required.'],403);
    if($action==='map_location_update'){
        try{update_map_location(db(),$user,$input);respond(['success'=>true]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
    }
    $location=bb_one(db(),'SELECT latitude,longitude,location_consent,location_updated_at FROM users WHERE id=?',[$user['id']]);
    respond(['data'=>['consent'=>(bool)$location['location_consent'],'latitude'=>$location['latitude']!==null?round((float)$location['latitude'],2):null,'longitude'=>$location['longitude']!==null?round((float)$location['longitude'],2):null,'updated_at'=>$location['location_updated_at']]]);
}
if($action==='nearby_donors'){
    if(!personal_account($user)&&$user['role']!=='hospital')respond(['error'=>'Use a personal or verified hospital account.'],403);
    $group=$_GET['blood_group']??'';
    if(!is_string($group)||!in_array($group,valid_blood_groups(),true))respond(['error'=>'Choose a valid blood group.'],422);
    try{$area=address_input($_GET,true);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
    $days=(int)app_setting('donation_interval_days',120);
    $rows=bb_all(db(),"SELECT u.id,u.blood_group,u.location,u.latitude,u.longitude,u.location_consent,u.location_updated_at FROM users u WHERE u.id<>? AND u.role IN ('donor','seeker') AND u.account_status='Active' AND u.donor_enabled=1 AND u.blood_group=? AND LOCATE(?,u.location)>0 AND u.is_available=1 AND u.screening_status='Eligible' AND u.location_consent=1 AND u.location_updated_at>=DATE_SUB(NOW(),INTERVAL 30 DAY) AND (u.last_donation_date IS NULL OR DATE_ADD(u.last_donation_date,INTERVAL $days DAY)<=CURDATE()) AND NOT EXISTS(SELECT 1 FROM blood_requests b WHERE b.accepted_by=u.id AND b.status='Accepted') AND NOT EXISTS(SELECT 1 FROM direct_donations d WHERE d.donor_id=u.id AND d.status IN ('Pending','Screened')) ORDER BY u.id DESC LIMIT 200",[$user['id'],$group,$area]);
    $points=[];foreach($rows as $row){$point=donor_map_point($row);if($point)$points[]=$point;}
    respond(['data'=>$points,'limit'=>200,'approximate'=>true]);
}
if($action==='reports'){
    if($user['role']!=='admin')respond(['error'=>'Central administrator access required.'],403);
    $kind=$_GET['kind']??'Requests';$from=$_GET['from']??date('Y-m-01');$to=$_GET['to']??date('Y-m-d');
    if(!is_string($kind)||!is_string($from)||!is_string($to))respond(['error'=>'Invalid report filters.'],422);
    try{$rows=report_rows(db(),$user,$kind,$from,$to);respond(['data'=>$rows,'kind'=>$kind,'from'=>$from,'to'=>$to,'limit'=>200,'snapshot'=>in_array($kind,['Stock','Clubs'],true)]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
}
if(in_array($action,['hospital_applications','hospital_application_review'],true)){
    if($user['role']!=='admin')respond(['error'=>'Central administrator access required.'],403);
    if($action==='hospital_application_review'){
        $id=filter_var($input['application_id']??0,FILTER_VALIDATE_INT);
        if(!$id||!is_string($input['decision']??null)||!is_string($input['note']??null))respond(['error'=>'Valid application, decision and note required.'],422);
        try{review_hospital_staff(db(),$user,$id,$input['decision'],$input['note']);respond(['success'=>true]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],409);}
    }
    $status=$_GET['status']??'Pending';
    if(!in_array($status,['Pending','Approved','Rejected'],true))respond(['error'=>'Invalid status filter.'],422);
    respond(['data'=>bb_all(db(),'SELECT a.id,a.employee_id,a.designation,a.department,a.status,a.review_note,a.created_at,u.full_name,u.email,u.phone,u.email_verified,u.phone_verified,h.name AS hospital_name,h.status AS hospital_status FROM hospital_staff_applications a JOIN users u ON u.id=a.user_id JOIN hospitals h ON h.id=a.hospital_id WHERE a.status=? ORDER BY a.created_at DESC,a.id DESC LIMIT 100',[$status])]);
}
if(in_array($action,['admin_overview','admin_accounts','admin_account_update'],true)){
    if($user['role']!=='admin')respond(['error'=>'Central administrator access required.'],403);
    if($action==='admin_account_update'){
        $id=filter_var($input['id']??0,FILTER_VALIDATE_INT);$op=$input['operation']??'';
        if(!$id||!is_string($op))respond(['error'=>'Valid account/action required.'],422);
        try{api_admin_account(db(),$user,$id,$op);respond(['success'=>true]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],409);}
    }
    if($action==='admin_accounts'){
        $search=$_GET['search']??'';
        $page=filter_var($_GET['page']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>1000]]);
        if(!is_string($search)||mb_strlen($search)>120||!$page)respond(['error'=>'Invalid search or page.'],422);
        $search=trim($search);
        $offset=($page-1)*20;
        $rows=bb_all(db(),"SELECT id,full_name,email,role,account_status,email_verified,phone_verified,
            IF(locked_until>NOW(),locked_until,NULL) AS locked_until
            FROM users WHERE LOCATE(?,full_name)>0 OR LOCATE(?,email)>0 ORDER BY id DESC LIMIT 21 OFFSET $offset",[$search,$search]);
        foreach($rows as &$account){
            $account['is_self']=(int)$account['id']===(int)$user['id'];
        }
        unset($account);
        respond(['data'=>array_slice($rows,0,20),'page'=>$page,'has_more'=>count($rows)>20]);
    }
    $summary=bb_one(db(),"SELECT
        (SELECT COUNT(*) FROM users WHERE account_status='Active') AS active_users,
        (SELECT COUNT(*) FROM hospital_staff_applications WHERE status='Pending') AS hospital_pending,
        (SELECT COUNT(*) FROM institution_memberships WHERE status='Pending') AS university_pending,
        (SELECT COUNT(*) FROM blood_requests WHERE prescription_status='Pending' AND status IN ('Pending','Accepted')
            AND seeker_id<>? AND (expires_at IS NULL OR expires_at>NOW())) AS prescriptions_pending",[$user['id']]);
    $institutions=bb_all(db(),"SELECT i.id,i.name,i.status,COUNT(*) AS pending
        FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id
        WHERE m.status='Pending' GROUP BY i.id,i.name,i.status ORDER BY pending DESC,i.name LIMIT 5");
    respond(['summary'=>$summary,'pending_institutions'=>$institutions,
        'hospital_applications'=>bb_all(db(),"SELECT a.id,u.full_name,h.name AS hospital_name FROM hospital_staff_applications a JOIN users u ON u.id=a.user_id JOIN hospitals h ON h.id=a.hospital_id WHERE a.status='Pending' ORDER BY a.id DESC LIMIT 20")]);
}
if(in_array($action,['community','community_action'],true)){
    if(!personal_account($user)&&$user['role']!=='admin')respond(['error'=>'Personal or administrator account required.'],403);
    if($action==='community_action'){
        if(!personal_account($user))respond(['error'=>'Use a personal account for membership and campaign registration.'],403);
        $op=$input['operation']??'';$club=filter_var($input['club_id']??0,FILTER_VALIDATE_INT);$event=filter_var($input['campaign_id']??0,FILTER_VALIDATE_INT);
        if(!$club||!in_array($op,['join','rsvp','unrsvp'],true))respond(['error'=>'Invalid community action.'],422);
        if($op==='join'&&($input['consent']??false)!==true)respond(['error'=>'Membership sharing consent required.'],422);
        try{club_action(db(),$user,['action'=>$op,'club_id'=>$club,'campaign_id'=>(int)$event,'consent'=>$op==='join']);respond(['success'=>true]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],409);}
    }
    $rows=bb_all(db(),"SELECT c.id,c.name,c.university,c.location,m.status AS membership FROM clubs c LEFT JOIN club_members m ON m.club_id=c.id AND m.user_id=? WHERE c.status='Approved' ORDER BY c.name LIMIT 100",[$user['id']]);
    foreach($rows as &$c)$c['campaigns']=bb_all(db(),'SELECT e.id,e.title,e.event_at,e.location,e.status,EXISTS(SELECT 1 FROM campaign_registrations r WHERE r.campaign_id=e.id AND r.user_id=?) AS registered FROM campaigns e WHERE e.club_id=? ORDER BY e.event_at DESC LIMIT 20',[$user['id'],$c['id']]);unset($c);
    respond(['data'=>$rows,'can_participate'=>personal_account($user)]);
}
if($action==='health_upload'){
    if(!personal_account($user))respond(['error'=>'Personal account required.'],403);
    try{$id=api_health_upload(db(),$user,$input,receive_private_upload('document'));respond(['document_id'=>$id],201);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
}
if(in_array($action,['health','health_update'],true)){
    if(!personal_account($user))respond(['error'=>'Personal-account access required.'],403);
    if($action==='health_update'){try{api_health_change(db(),$user,$input);respond(['success'=>true]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}}
    $profile=bb_one(db(),'SELECT blood_group,donor_enabled,reminders_enabled,screening_status,last_donation_date,is_available FROM users WHERE id=?',[$user['id']]);
    $profile['donor_status']=donor_effective_status($profile);
    $profile['next_date']=$profile['donor_status']==='Temporarily Unavailable'?next_eligible_date($profile['last_donation_date']):null;
    respond(['profile'=>$profile,'documents'=>bb_all(db(),"SELECT id,test_name,test_value,test_unit,test_date,lab_name,status FROM private_documents WHERE owner_id=? AND kind='Health' ORDER BY id DESC LIMIT 100",[$user['id']]),'hospitals'=>bb_all(db(),"SELECT id,name FROM hospitals WHERE status='Verified' ORDER BY name"),'shares'=>bb_all(db(),'SELECT h.id,h.name FROM health_access a JOIN hospitals h ON h.id=a.hospital_id WHERE a.donor_id=?',[$user['id']])]);
}
if(in_array($action,['prescriptions','prescription_review'],true)){
    if(!in_array($user['role'],['hospital','admin'],true))respond(['error'=>'Reviewer access required.'],403);
    if($action==='prescriptions'){
        $scope='b.seeker_id<>?';$args=[$user['id']];
        if($user['role']==='hospital'){$scope.=' AND b.review_hospital_id=?';$args[]=$user['hospital_id'];}
        $rows=bb_all(db(),"SELECT b.id,b.blood_group,b.status,b.prescription_status,b.expires_at FROM blood_requests b WHERE $scope ORDER BY CASE WHEN b.prescription_status='Pending' AND b.status IN ('Pending','Accepted')
            AND (b.expires_at IS NULL OR b.expires_at>NOW()) THEN 0 ELSE 1 END,b.id DESC LIMIT 100",$args);
        foreach($rows as &$r){$r['documents']=bb_all(db(),"SELECT id,created_at,status FROM private_documents WHERE request_id=? AND kind='Prescription' ORDER BY id DESC",[$r['id']]);}unset($r);
        respond(['data'=>$rows]);
    }
    if(!is_string($input['status']??null)||!is_string($input['note']??null))respond(['error'=>'Review result and reason required.'],422);
    try{bb_transaction(db(),fn()=>review_prescription(db(),$user,(int)($input['id']??0),(int)($input['document_id']??0),$input['status'],$input['note']));respond(['success'=>true]);}
    catch(DomainException $e){respond(['error'=>$e->getMessage()],409);}
}
if(in_array($action,['hospital_dashboard','stock','donations','donation_update','reservations','reservation_update','stock_update','stock_thresholds'],true)){
    try{hospital_route($action,$user,$input??[]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],409);}
}
if($action==='contact_preferences')respond(['preferences'=>bb_one(db(),'SELECT contact_public,whatsapp_enabled FROM directory_preferences WHERE user_id=?',[$user['id']])??['contact_public'=>0,'whatsapp_enabled'=>0]]);
if($action==='contact_consent'){
    if(!personal_account($user)||!is_bool($input['contact_public']??null)||!is_bool($input['whatsapp_enabled']??null))respond(['error'=>'Valid personal-account contact choices required.'],422);
    if($input['contact_public']&&!directory_contact($user['phone'],true,$input['whatsapp_enabled']))respond(['error'=>'A valid registered Bangladesh mobile number is required.'],422);
    bb_exec(db(),'INSERT INTO directory_preferences(user_id,contact_public,whatsapp_enabled) VALUES(?,?,?) ON DUPLICATE KEY UPDATE contact_public=VALUES(contact_public),whatsapp_enabled=VALUES(whatsapp_enabled)',[$user['id'],(int)$input['contact_public'],(int)$input['whatsapp_enabled']]);
    respond(['success'=>true]);
}
if(in_array($action,['affiliations','directory_consent','institution_join','institution_members','institution_review','institution_create','institution_admin_assign','institution_registry','institution_status','institution_clubs','institution_club_link','club_choices'],true)) {
    try{institution_route($action,$user,$input??[]);}catch(DomainException $e){respond(['error'=>$e->getMessage()],422);}
}
if($action==='logout') {
    $_SESSION=[];session_regenerate_id(true);respond(['success'=>true,'csrf_token'=>csrf_token()]);
}
if($action==='personal_overview')respond(['overview'=>api_personal_overview(db(),$user)]);
if(in_array($action,['login','me'],true)) {
    $profile=bb_one(db(),'SELECT * FROM users WHERE id=?',[$user['id']]);
    respond(['user'=>['id'=>(int)$user['id'],'name'=>$user['full_name'],'role'=>$user['role'],'blood_group'=>$user['blood_group'],'location'=>$user['location'],'university_admin'=>(bool)bb_one(db(),"SELECT m.id FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=? AND m.member_role='Administrator' AND m.status='Approved' AND i.status='Active'",[$user['id']]),'donor_status'=>personal_account($user)?donor_effective_status($profile):null], 'csrf_token'=>csrf_token()]);
}
if($action==='notifications'){
    $unread=($_GET['unread']??'0')==='1';
    $condition=$unread?' AND read_at IS NULL':'';
    $rows=bb_all(db(),"SELECT id,title,message,type,link,created_at,read_at FROM notifications WHERE user_id=?$condition ORDER BY id DESC LIMIT 100",[$user['id']]);
    respond(['data'=>$rows,'unread_count'=>unread_notification_count((int)$user['id'])]);
}
if($action==='read_notifications') {
    $id=$input['id']??null;
    if($id!==null && (!filter_var($id,FILTER_VALIDATE_INT) || (int)$id<1)) respond(['error'=>'Invalid notification ID.'],422);
    if($id===null) bb_exec(db(),'UPDATE notifications SET read_at=NOW() WHERE user_id=? AND read_at IS NULL',[$user['id']]);
    else bb_exec(db(),'UPDATE notifications SET read_at=NOW() WHERE user_id=? AND id=? AND read_at IS NULL',[$user['id'],(int)$id]);
    respond(['success'=>true]);
}
if($action==='history') {
    $where='dh.donor_id=?';$args=[$user['id']];
    if($user['role']==='hospital') {$where='(dh.hospital_id=? OR dh.verified_by_user_id=?)';$args=[$user['hospital_id'],$user['id']];}
    elseif($user['role']==='admin') {$where='1=1';$args=[];}
    respond(['data'=>bb_all(db(),"SELECT dh.id,dh.blood_group,dh.units,dh.donation_date,dh.request_id,h.name AS hospital_name FROM donation_history dh LEFT JOIN hospitals h ON h.id=dh.hospital_id WHERE $where ORDER BY dh.donation_date DESC,dh.id DESC LIMIT 100",$args)]);
}
if($action==='options') respond(['locations'=>bangladesh_location_hierarchy(),'hospitals'=>bb_all(db(),"SELECT id,name FROM hospitals WHERE status='Verified' ORDER BY name")]);
if($action==='create') {
    if(!in_array($user['role'],['donor','seeker','hospital'],true)) respond(['error'=>'This account cannot create requests.'],403);
    try {
        $upload=receive_private_upload('prescription');
        $id=api_create_request(db(),$user,$input,$upload);
        respond(['request'=>api_request_details(db(),$user,$id)],201);
    } catch(DomainException $error) {respond(['error'=>$error->getMessage()],422);}
}
if(in_array($action,['request','respond'],true)) {
    $id=filter_var($action==='request'?($_GET['id']??null):($input['id']??null),FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    if(!$id) respond(['error'=>'A valid request ID is required.'],422);
    try {
        if($action==='request') $details=api_request_details(db(),$user,$id);
        else {
            $operation=$input['operation']??'';
            if(!is_string($operation) || !in_array($operation,['interest','select','confirm','donated','receipt','withdraw'],true)) respond(['error'=>'Invalid request operation.'],422);
            $candidate=filter_var($input['candidate_id']??0,FILTER_VALIDATE_INT);
            if($operation==='select' && (!$candidate || $candidate<1)) respond(['error'=>'Select a donor.'],422);
            $details=api_request_respond(db(),$user,$id,$operation,(int)$candidate);
        }
        respond(['request'=>$details]);
    } catch(DomainException $error) { respond(['error'=>$error->getMessage()],409); }
}
$page=max(1,min(10000,(int)($_GET['page']??1)));$limit=20;$offset=($page-1)*$limit;
if($action==='donors') {
    $group=(string)($_GET['blood_group']??'A+');$area=trim((string)($_GET['area']??''));
    if(!in_array($group,valid_blood_groups(),true)||strlen($area)>120) respond(['error'=>'Choose a valid blood group and area.'],422);
    $days=(int)app_setting('donation_interval_days',120);
    // Return directory fields only: no phone, email, health data or coordinates.
    $rows=bb_all(db(),"SELECT u.id,u.full_name AS name,u.blood_group,u.location FROM users u
        WHERE u.id<>? AND u.role IN ('donor','seeker') AND u.account_status='Active'
        AND u.donor_enabled=1 AND u.is_available=1 AND u.screening_status='Eligible'
        AND u.blood_group=? AND LOCATE(?,u.location)>0
        AND (u.last_donation_date IS NULL OR DATE_ADD(u.last_donation_date,INTERVAL $days DAY)<=CURDATE())
        AND NOT EXISTS(SELECT 1 FROM blood_requests b WHERE b.accepted_by=u.id AND b.status='Accepted' AND b.source_type='Donor')
        AND NOT EXISTS(SELECT 1 FROM direct_donations d WHERE d.donor_id=u.id AND d.status IN ('Pending','Screened'))
        ORDER BY u.id DESC LIMIT 21 OFFSET $offset",[$user['id'],$group,$area]);
} else {
    // Scope by ownership, previous response or assigned hospital. New donor matches
    // expose only reviewed, unexpired requests and never patient documents.
    $args=[];
    if($user['role']==='hospital') {$where='(b.hospital_id=? OR b.review_hospital_id=? OR b.seeker_id=?)';$args=[$user['hospital_id'],$user['hospital_id'],$user['id']];}
    elseif(personal_account($user)) {
        $scope=$_GET['scope']??'all';
        if(!is_string($scope))respond(['error'=>'Invalid request view.'],422);
        respond(api_personal_requests(db(),$user,$scope,$page));
    } elseif($user['role']==='admin') $where='1=1';
    else respond(['error'=>'Access denied.'],403);
    $rows=bb_all(db(),"SELECT b.id,b.blood_group,b.units,b.location,b.source_type,b.urgency,b.status,b.prescription_status,b.created_at FROM blood_requests b WHERE $where ORDER BY b.id DESC LIMIT 21 OFFSET $offset",$args);
}
respond(['data'=>array_slice($rows,0,$limit),'page'=>$page,'has_more'=>count($rows)>$limit]);
