<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/institutions.php';
migrate_institutions(db());
bb_transaction(db(),function():void{
    $pdo=db();$admin=bb_one($pdo,"SELECT id FROM users WHERE email='admin@bloodbridge.test' AND role='admin'");
    if(!$admin)throw new DomainException('Existing demo central admin required.');
    $i=bb_one($pdo,"SELECT id FROM institutions WHERE name='Demo University Network'");
    if(!$i){bb_exec($pdo,"INSERT INTO institutions(name,kind,reference,created_by) VALUES('Demo University Network','University','Fictional demonstration institution',?)",[$admin['id']]);$institution=(int)$pdo->lastInsertId();}else $institution=(int)$i['id'];
    $u=bb_one($pdo,"SELECT id FROM users WHERE email='university.admin@bloodbridge.test'");
    if(!$u){bb_exec($pdo,"INSERT INTO users(full_name,email,password_hash,role,location,phone,account_status,email_verified,phone_verified) VALUES('Demo University Administrator','university.admin@bloodbridge.test',?,'seeker','Dhaka Division',NULL,'Active',1,1)",[password_hash('UniversityDemo!2026',PASSWORD_DEFAULT)]);$uid=(int)$pdo->lastInsertId();}else $uid=(int)$u['id'];
    bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status,reviewed_by) VALUES(?,?,'Administrator','Approved',?) ON DUPLICATE KEY UPDATE id=id",[$institution,$uid,$admin['id']]);
    foreach(['demo.donor1@bloodbridge.test','demo.donor2@bloodbridge.test','demo.donor3@bloodbridge.test']as $email){
        $d=bb_one($pdo,'SELECT id FROM users WHERE email=?',[$email]);if(!$d)continue;
        bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status,student_reference,reviewed_by) VALUES(?,?,'Student','Approved','FICTIONAL-DEMO',?) ON DUPLICATE KEY UPDATE id=id",[$institution,$d['id'],$admin['id']]);
    }
    foreach(['donor2@bloodbridge.test','demo.donor1@bloodbridge.test','demo.donor2@bloodbridge.test','demo.donor3@bloodbridge.test','demo.donor4@bloodbridge.test','demo.donor5@bloodbridge.test']as $email){
        $d=bb_one($pdo,'SELECT id FROM users WHERE email=?',[$email]);if($d)bb_exec($pdo,'INSERT IGNORE INTO directory_preferences(user_id,is_public) VALUES(?,1)',[$d['id']]);
    }
});
echo "Fictional university workspace and public demo donor cards ready.\n";
