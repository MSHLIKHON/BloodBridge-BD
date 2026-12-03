// Explicit, offline homepage samples. No real names, numbers or accounts.
window.BloodBridgeDemoHome={
    locations:{Dhaka:{Dhaka:['Badda','Mirpur','Shahbag'],Gazipur:['Gazipur Sadar']},Chattogram:{Chattogram:['Panchlaish','Kotwali']},Rajshahi:{Rajshahi:['Boalia']}},
    institutions:[{id:1,name:'Demo University',kind:'University'}],
    donors:[['Karim Demo','A+','Mirpur, Dhaka, Dhaka Division',false],['Ayesha Demo','B+','Badda, Dhaka, Dhaka Division',true],['Farhan Demo','O+','Shahbag, Dhaka, Dhaka Division',false],['Nusrat Demo','AB+','Panchlaish, Chattogram, Chattogram Division',true],['Sabbir Demo','A-','Gazipur Sadar, Gazipur, Dhaka Division',true],['Mim Demo','O-','Boalia, Rajshahi, Rajshahi Division',false]].map(([name,blood_group,location,student],i)=>({id:9000+i,name,blood_group,location,status:'Available · Demo',contact:null,affiliations:student?[{name:'Demo University',member_role:'Student'}]:[]}))
};
window.BloodBridgeDemoSearch=function(params){
    const data=window.BloodBridgeDemoHome.donors.filter(d=>(!params.blood_group||d.blood_group===params.blood_group)&&(!params.division||d.location.includes(params.division+' Division'))&&(!params.district||d.location.includes(params.district+', '))&&(!params.upazila||d.location.startsWith(params.upazila+', '))&&(!params.locality||d.location.toLowerCase().includes(params.locality.toLowerCase()))&&(!params.institution_id||d.affiliations.length));
    return {data,page:1,has_more:false};
};
