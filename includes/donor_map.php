<?php
declare(strict_types=1);
function donor_map_point(array $donor,?int $now=null):?array {
    $now??=time();$updated=strtotime((string)($donor['location_updated_at']??''));
    if(empty($donor['location_consent'])||!$updated||$updated>$now||$updated<$now-30*86400)return null;
    $lat=filter_var($donor['latitude']??null,FILTER_VALIDATE_FLOAT);$lng=filter_var($donor['longitude']??null,FILTER_VALIDATE_FLOAT);
    if($lat===false||$lng===false||$lat<20.5||$lat>26.7||$lng<88||$lng>92.7)return null;
    return ['label'=>'Available donor #'.(int)$donor['id'],'blood_group'=>$donor['blood_group'],'latitude'=>round($lat,2),'longitude'=>round($lng,2),'area'=>$donor['location']];
}
