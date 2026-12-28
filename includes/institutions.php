<?php
declare(strict_types=1);

function migrate_institutions(PDO $pdo):void {
    $pdo->exec("CREATE TABLE IF NOT EXISTS institutions (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,name VARCHAR(160) NOT NULL,
      kind ENUM('University','Organization') NOT NULL DEFAULT 'University',
      status ENUM('Active','Suspended') NOT NULL DEFAULT 'Active',
      reference VARCHAR(255) NOT NULL,created_by INT UNSIGNED NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY unique_institution(name)
    ) ENGINE=InnoDB");
    $pdo->exec("CREATE TABLE IF NOT EXISTS institution_memberships (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,institution_id INT UNSIGNED NOT NULL,
      user_id INT UNSIGNED NOT NULL,member_role ENUM('Student','Member','Administrator') NOT NULL,
      status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
      student_reference VARCHAR(120) NULL,review_note VARCHAR(500) NULL,reviewed_by INT UNSIGNED NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY one_membership(institution_id,user_id),
      FOREIGN KEY(institution_id) REFERENCES institutions(id),FOREIGN KEY(user_id) REFERENCES users(id)
    ) ENGINE=InnoDB");
    $pdo->exec("CREATE TABLE IF NOT EXISTS directory_preferences (
      user_id INT UNSIGNED PRIMARY KEY,is_public TINYINT(1) NOT NULL DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    ) ENGINE=InnoDB");
    $pdo->exec("CREATE TABLE IF NOT EXISTS institution_student_cards (
      membership_id INT UNSIGNED PRIMARY KEY,mime_type VARCHAR(50) NOT NULL,
      size_bytes INT UNSIGNED NOT NULL,file_data MEDIUMBLOB NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(membership_id) REFERENCES institution_memberships(id) ON DELETE CASCADE
    ) ENGINE=InnoDB");
    $pdo->exec("CREATE TABLE IF NOT EXISTS institution_clubs (
      club_id INT UNSIGNED PRIMARY KEY,institution_id INT UNSIGNED NOT NULL,
      linked_by INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(club_id) REFERENCES clubs(id),FOREIGN KEY(institution_id) REFERENCES institutions(id)
    ) ENGINE=InnoDB");
    foreach(['contact_public','whatsapp_enabled'] as $column){
        $check=bb_one($pdo,'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=\'directory_preferences\' AND COLUMN_NAME=?',[$column]);
        if(!(int)$check['n'])$pdo->exec('ALTER TABLE directory_preferences ADD COLUMN '.$column.' TINYINT(1) NOT NULL DEFAULT 0');
    }
}
function directory_contact(?string $phone,bool $consent,bool $whatsapp):?array {
    if(!$consent)return null;
    $phone=preg_replace('/[\s()-]/','',$phone??'');
    if(!preg_match('/^(?:\+?88)?(01[3-9][0-9]{8})$/',$phone,$m))return null;
    return ['number'=>'+88'.$m[1],'whatsapp'=>$whatsapp];
}
function institution_admin(PDO $pdo,array $actor,int $institution):bool {
    if($actor['role']==='admin')return true;
    return personal_account($actor) && bb_one($pdo,"SELECT m.id FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=? AND m.institution_id=? AND m.member_role='Administrator' AND m.status='Approved' AND i.status='Active'",[$actor['id'],$institution])!==null;
}
/** A bounded review queue; references remain restricted to assigned reviewers. */
function institution_member_page(PDO $pdo,array $actor,int $institution,string $status='all',int $page=1):array {
    if(!in_array($status,['all','Pending','Approved','Rejected'],true)||$page<1||$page>1000)throw new DomainException('Choose a valid membership view.');
    if($institution<1||!institution_admin($pdo,$actor,$institution))throw new DomainException('Institution administrator access required.');
    if(!bb_one($pdo,'SELECT id FROM institutions WHERE id=?',[$institution]))throw new DomainException('Institution unavailable.');
    $counts=['Pending'=>0,'Approved'=>0,'Rejected'=>0];
    foreach(bb_all($pdo,'SELECT status,COUNT(*) AS n FROM institution_memberships WHERE institution_id=? GROUP BY status',[$institution])as $row)$counts[$row['status']]=(int)$row['n'];
    $args=[$institution];$where='m.institution_id=?';
    if($status!=='all'){$where.=' AND m.status=?';$args[]=$status;}
    $offset=($page-1)*20;
    $members=bb_all($pdo,"SELECT m.id,m.user_id,u.full_name,m.member_role,m.status,m.student_reference,
        EXISTS(SELECT 1 FROM institution_student_cards c WHERE c.membership_id=m.id) AS has_student_card
        FROM institution_memberships m JOIN users u ON u.id=m.user_id WHERE $where
        ORDER BY CASE WHEN m.status='Pending' THEN 0 ELSE 1 END,m.id DESC LIMIT 21 OFFSET $offset",$args);
    $more=count($members)>20;$members=array_slice($members,0,20);
    foreach($members as &$member){$member['can_review']=(int)$member['user_id']!==(int)$actor['id']&&($member['member_role']!=='Administrator'||$actor['role']==='admin');unset($member['user_id']);}unset($member);
    return ['data'=>$members,'counts'=>$counts,'page'=>$page,'has_more'=>$more,'status'=>$status];
}
function institution_join(PDO $pdo,array $actor,int $institution,string $reference):void {
    if(!personal_account($actor))throw new DomainException('Use a personal account to join an institution.');
    $reference=trim($reference);
    if(strlen($reference)<2 || strlen($reference)>120)throw new DomainException('Enter a student or membership reference within 120 characters.');
    bb_transaction($pdo,function()use($pdo,$actor,$institution,$reference):void {
        $i=bb_one($pdo,"SELECT * FROM institutions WHERE id=? AND status='Active' FOR UPDATE",[$institution]);
        if(!$i)throw new DomainException('Institution unavailable.');
        if(bb_one($pdo,'SELECT id FROM institution_memberships WHERE institution_id=? AND user_id=?',[$institution,$actor['id']]))throw new DomainException('A membership already exists. Contact your reviewer to resolve it.');
        if(bb_one($pdo,"SELECT id FROM institution_memberships WHERE institution_id=? AND student_reference=? AND status IN ('Pending','Approved')",[$institution,$reference]))throw new DomainException('This student or membership reference is already registered. Contact your institution administrator.');
        bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,student_reference) VALUES(?,?,?,?)",[$institution,$actor['id'],$i['kind']==='University'?'Student':'Member',$reference]);
        audit_log($pdo,(int)$actor['id'],'Request institution membership','Institution',$institution,'Pending verification');
        notify_admins($pdo,'Institution membership pending','A new membership request needs verification.','design/v2/index.html?live=1');
        foreach(bb_all($pdo,"SELECT u.id FROM institution_memberships m JOIN users u ON u.id=m.user_id WHERE m.institution_id=? AND m.member_role='Administrator' AND m.status='Approved' AND u.account_status='Active'",[$institution])as $reviewer)create_notification($pdo,(int)$reviewer['id'],'Student membership pending','A new membership request needs verification.','design/v2/index.html?live=1','Account');
    });
}
function institution_review(PDO $pdo,array $actor,int $membership,string $decision,string $note):void {
    if(!in_array($decision,['Approved','Rejected'],true)||trim($note)===''||strlen($note)>500)throw new DomainException('Choose a decision and record a reason.');
    bb_transaction($pdo,function()use($pdo,$actor,$membership,$decision,$note):void {
        $m=bb_one($pdo,'SELECT * FROM institution_memberships WHERE id=? FOR UPDATE',[$membership]);
        if(!$m || !institution_admin($pdo,$actor,(int)$m['institution_id']))throw new DomainException('You cannot review this institution.');
        if((int)$m['user_id']===(int)$actor['id'])throw new DomainException('You cannot approve your own membership.');
        if($m['member_role']==='Administrator' && $actor['role']!=='admin')throw new DomainException('Only the central administrator can manage university administrators.');
        bb_exec($pdo,'UPDATE institution_memberships SET status=?,review_note=?,reviewed_by=? WHERE id=?',[$decision,$note,$actor['id'],$membership]);
        audit_log($pdo,(int)$actor['id'],'Review institution membership','InstitutionMembership',$membership,$decision);
        create_notification($pdo,(int)$m['user_id'],'Institution membership updated','Your institution membership is now '.$decision.'.','design/v2/index.html?live=1','Account');
    });
}
