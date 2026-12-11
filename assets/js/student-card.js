(() => {
  const input=document.getElementById('student-card');
  const status=document.getElementById('student-card-status');
  if(!input||!status)return;
  input.addEventListener('change',()=>{
    input.setCustomValidity('');
    const file=input.files?.[0];
    if(!file){status.textContent='No file selected.';return;}
    if(file.size===0||file.size>2*1024*1024){
      input.setCustomValidity('Choose a file between 1 byte and 2 MB.');
      status.textContent='File is too large or empty. Choose a card up to 2 MB.';
      return;
    }
    if(file.type&&!['image/jpeg','image/png','application/pdf'].includes(file.type)){
      input.setCustomValidity('Choose a JPG, PNG or PDF.');
      status.textContent='Choose a JPG, PNG or PDF card image.';
      return;
    }
    status.textContent=`Selected: ${file.name} · ${Math.ceil(file.size/1024)} KB. Uploaded only when you submit registration.`;
  });
})();
