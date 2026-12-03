<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../includes/auth.php';
$options=getopt('',['email:','apply']);$email=$options['email']??'';
if(!is_string($email)||!filter_var($email,FILTER_VALIDATE_EMAIL)){fwrite(STDERR,"Use: php bin/grant_admin.php --email=verified@example.com [--apply]\nWithout --apply, no account is changed.\n");exit(1);}
try{
 bb_transaction(db(),function()use($email,$options):void{
  $u=bb_one(db(),'SELECT * FROM users WHERE email=? FOR UPDATE',[$email]);
  if(!$u||$u['account_status']!=='Active'||!$u['email_verified']||!$u['phone_verified'])throw new DomainException('Use an existing active account with completed contact verification.');
  if($u['role']==='admin'){echo "This account is already a main administrator.\n";return;}
  if(!in_array($u['role'],['donor','seeker'],true))throw new DomainException('Use a separate personal account, not a hospital staff account.');
  if(bb_one(db(),"SELECT id FROM blood_requests WHERE accepted_by=? AND status='Accepted'",[$u['id']])||bb_one(db(),"SELECT id FROM direct_donations WHERE donor_id=? AND status IN ('Pending','Screened')",[$u['id']]))throw new DomainException('Resolve active donation commitments first.');
  if(!array_key_exists('apply',$options)){echo "Eligible account found. Main admin controls all users, institutions and hospitals. Re-run with --apply only to grant this access. No account changed.\n";return;}
  bb_exec(db(),"UPDATE users SET role='admin',donor_enabled=0,is_available=0 WHERE id=?",[$u['id']]);
  audit_log(db(),null,'Grant main admin from server CLI','User',(int)$u['id'],'Authorized server operator');
  echo "Main administrator access granted and audited.\n";
 });
}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);}
