(() => {
  'use strict';
  const $=id=>document.getElementById(id), node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const make=(tag,attrs={})=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n[k]=v;return n;};
  const action=(text,fn,cls='')=>{const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
  const id=()=>crypto.randomUUID(), money=n=>n===null?'السعر غير محدد':new Intl.NumberFormat('en-IQ').format(n)+' د.ع';
  let catalog,version,editing,kind,dirty=false,noticeTimer,revision=0,saving=false;
  function message(text,error=false){const n=$('notice');n.textContent=text;n.classList.toggle('error',error);n.hidden=false;clearTimeout(noticeTimer);if(!error)noticeTimer=setTimeout(()=>n.hidden=true,5000);}
  async function api(actionName,extra={}) {
    let response;
    const url=window.PIALA_API_URL;
    const token=sessionStorage.getItem('piala-admin-session');
    try {response=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({action:actionName,...extra})});}
    catch {throw Error('تعذر الاتصال بخادم القائمة. تحقق من الإنترنت وحاول مجدداً.');}
    const result=await response.json().catch(()=>({error:'استجابة غير صالحة من الخادم'}));
    if(!response.ok)throw Error(result.error||'تعذر حفظ التغييرات');
    if(result.token)sessionStorage.setItem('piala-admin-session',result.token);
    if(actionName==='logout')sessionStorage.removeItem('piala-admin-session');
    return result;
  }
  async function refresh(){
    try {
      const token=sessionStorage.getItem('piala-admin-session');
      const response=await fetch(window.PIALA_API_URL+'?action=status',{cache:'no-store',headers:token?{authorization:'Bearer '+token}:{}});
      const status=await response.json();
      if(!response.ok||status.error)throw Error(status.error||'تعذر الوصول لخادم القائمة');
      $('auth-title').textContent='دخول الإدارة';
      $('auth-hint').textContent='أدخل رمز الإدارة. يمكنك تغييره بعد الدخول من الإعدادات.';
      $('auth-submit').textContent='دخول';
      if(status.authenticated){
        const r=await fetch(window.PIALA_API_URL+'?action=catalog',{cache:'no-store'});
        if(!r.ok)throw Error('تعذر تحميل القائمة من قاعدة البيانات');
        const data=await r.json();version=data.version;catalog={categories:data.categories,products:data.products};
        dirty=false;revision=0;$('auth-panel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;render();showPreviewImport();
      } else {$('auth-panel').hidden=false;$('dashboard').hidden=true;$('logout').hidden=true;}
    }catch(e){message(e.message,true);}
  }
  $('auth-form').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('auth-submit');b.disabled=true;
    try{await api('login',{pin:$('pin').value});$('pin').value='';await refresh();}
    catch(err){message(err.message,true);}finally{b.disabled=false;}
  });
  $('logout').addEventListener('click',async()=>{try{await api('logout');await refresh();}catch(e){message(e.message,true);}});
  $('pin-form').addEventListener('submit',async e=>{
    e.preventDefault();const form=e.target;
    try{await api('changePin',{oldPin:form.elements.namedItem('oldPin').value,newPin:form.elements.namedItem('newPin').value});form.reset();message('تم تغيير الرمز وإغلاق الجلسات السابقة.');}
    catch(err){message(err.message,true);}
  });
  document.querySelectorAll('.a-tab').forEach(tab=>tab.addEventListener('click',()=>{
    document.querySelectorAll('.a-tab').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));
    for(const name of ['products','categories','settings'])$(name+'-panel').hidden=tab.dataset.tab!==name;
  }));
  function render(){
    const cats=$('category-list'),prods=$('product-list');cats.replaceChildren();prods.replaceChildren();
    for(const c of catalog.categories){
      const row=node('article','a-row'),main=node('div','a-row-main'),info=node('div');info.append(node('strong','',c.name),node('small','',catalog.products.filter(p=>p.categoryId===c.id).length+' منتج'));main.append(info);
      const controls=node('div','a-row-actions');controls.append(action('تعديل',()=>editCategory(c)),action('حذف',()=>removeCategory(c),'a-danger'));row.append(main,controls);cats.append(row);
    }
    for(const p of catalog.products){
      const row=node('article','a-row'),main=node('div','a-row-main'),info=node('div');
      if(p.images?.[0])main.append(make('img',{src:p.images[0],alt:''}));
      info.append(node('strong','',p.name),node('small','',(catalog.categories.find(c=>c.id===p.categoryId)?.name||'')+' · '+(p.requiresOrigin?'سعر حسب المحصول':money(p.basePrice))));
      if(!p.available)info.append(node('small','a-status-unavailable','غير متوفر'));
      main.append(info);const controls=node('div','a-row-actions');
      controls.append(action('تعديل',()=>editProduct(p)),action(p.available?'تعطيل':'إتاحة',()=>{p.available=!p.available;changed();},''),
        action('حذف',()=>{if(confirm('حذف «'+p.name+'» من القائمة؟')){catalog.products=catalog.products.filter(x=>x.id!==p.id);changed();}},'a-danger'));
      row.append(main,controls);prods.append(row);
    }
    $('save').textContent=saving?'جارٍ النشر…':dirty?'إعادة محاولة الحفظ':'كل التغييرات منشورة';
  }
  function changed(){revision++;dirty=true;render();saveChanges();}
  async function saveChanges(){
    if(saving||!dirty)return;
    saving=true;const button=$('save');button.disabled=true;render();
    try{
      while(dirty){
        const at=revision,snapshot=structuredClone(catalog);
        const r=await api('save',{version,catalog:snapshot});version=r.version;
        dirty=revision!==at;
      }
      message('نُشرت التغييرات. حدّث صفحة المنيو لمشاهدتها.');
    }catch(e){message(e.message+' — التعديل باقٍ هنا؛ اضغط «إعادة محاولة الحفظ».',true);}
    finally{saving=false;button.disabled=false;render();}
  }
  $('save').addEventListener('click',saveChanges);
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  $('add-category').addEventListener('click',()=>editCategory(null));
  $('add-product').addEventListener('click',()=>editProduct(null));
  function previewData(){
    try{const value=JSON.parse(localStorage.getItem('piala-demo-catalog')||'null');return value&&Array.isArray(value.categories)&&Array.isArray(value.products)?value:null;}
    catch{return null;}
  }
  function showPreviewImport(){
    const old=previewData(),button=$('import-preview');
    button.hidden=!old;
    if(old)button.textContent='نقل '+old.products.length+' منتج من المعاينة القديمة إلى القائمة الحية';
  }
  $('import-preview').addEventListener('click',async()=>{
    const old=previewData();if(!old)return;
    if(dirty||saving){message('انتظر اكتمال نشر التعديلات الحالية قبل نقل المعاينة.',true);return;}
    if(!confirm('نقل نسخة المعاينة القديمة إلى القائمة الحية؟ سيحلّ محتواها محل القائمة الحالية لكل الزبائن.'))return;
    const button=$('import-preview');button.disabled=true;button.textContent='جارٍ نقل المنتجات والصور…';
    try{
      const next={categories:old.categories,products:old.products.map(p=>({
        nameEn:'',description:'',ingredients:[],priceNote:'',featured:false,...p,
        available:p.available!==false,images:p.images||[],origins:p.origins||[],optionGroups:p.optionGroups||[]
      }))};
      for(const p of next.products){
        for(const images of [p.images,...p.origins.map(o=>o.images||[])]){
          for(let i=0;i<images.length;i++)if(images[i].startsWith('data:image/webp;base64,'))images[i]=(await api('upload',{data:images[i]})).url;
        }
      }
      const result=await api('save',{version,catalog:next});
      version=result.version;catalog=next;dirty=false;localStorage.removeItem('piala-demo-catalog');render();showPreviewImport();
      message('نُقلت منتجات المعاينة إلى القائمة الحية. حدّث المنيو لرؤيتها.');
    }catch(e){message(e.message,true);}finally{button.disabled=false;showPreviewImport();}
  });
  function removeCategory(c){
    if(catalog.products.some(p=>p.categoryId===c.id)){message('انقل منتجات القسم أو احذفها أولاً.',true);return;}
    if(confirm('حذف قسم «'+c.name+'»؟')){catalog.categories=catalog.categories.filter(x=>x.id!==c.id);changed();}
  }
  const dialog=$('edit-dialog'),fields=$('edit-fields');
  $('close-dialog').onclick=$('cancel-dialog').onclick=()=>dialog.close();
  function labeled(title,control,cls=''){const label=node('label',cls,title);label.append(control);return label;}
  const input=(value='',type='text',placeholder='')=>make('input',{type,value:String(value??''),placeholder});
  const checkbox=(text,checked)=>{const label=node('label','a-check',text),box=make('input',{type:'checkbox',checked:!!checked});label.prepend(box);return [label,box];};
  const section=(title,add)=>{const wrap=node('div','a-sub'),head=node('div','a-sub-head');head.append(node('h3','',title),action('+ إضافة',add));wrap.append(head);return wrap;};
  function editCategory(c){
    kind='category';editing=c;$('edit-title').textContent=c?'تعديل القسم':'إضافة قسم';fields.replaceChildren();
    const name=input(c?.name||'');name.required=true;name.maxLength=100;fields.append(labeled('اسم القسم',name));
    fields.append(node('p','a-help','المنتجات في القسم ستظهر بنفس الاسم الجديد.'));fields._collect=()=>({name:name.value.trim()});dialog.showModal();name.focus();
  }
  function originRow(list,o={}){
    const row=node('div','a-entry');row.dataset.id=o.id||id();
    const name=input(o.name||'');name.required=true;name.placeholder='برازيلي';
    const price=input(o.price,'number','السعر بالدينار');price.min='0';price.step='1';price.max='100000000';
    const remove=action('×',()=>row.remove());remove.setAttribute('aria-label','حذف المحصول');
    row.append(labeled('المحصول',name),labeled('السعر الكامل',price),remove);list.append(row);
    row._collect=()=>({...o,id:row.dataset.id,name:name.value.trim(),price:price.value===''?null:Number(price.value),available:true,images:o.images||[],tastingNotes:o.tastingNotes||[]});
  }
  function optionRow(list,o={}){
    const row=node('div','a-entry');row.dataset.id=o.id||id();
    const name=input(o.name||'');name.required=true;name.placeholder='فانيلا';
    const price=input(o.price??0,'number','زيادة السعر');price.min='0';price.step='1';price.max='100000000';price.required=true;
    const remove=action('×',()=>row.remove());remove.setAttribute('aria-label','حذف الخيار');
    row.append(labeled('الخيار',name),labeled('الزيادة بالدينار',price),remove);list.append(row);
    row._collect=()=>({...o,id:row.dataset.id,name:name.value.trim(),price:Number(price.value),available:true});
  }
  function groupRow(list,g={}){
    const wrap=node('div','a-group');wrap.dataset.id=g.id||id();
    const name=input(g.name||'');name.required=true;name.placeholder='النكهة';
    const min=input(g.min??0,'number'),max=input(g.max??1,'number');min.min=max.min='0';min.step=max.step='1';min.required=max.required=true;
    const head=node('div','a-sub-head');head.append(labeled('اسم المجموعة',name),action('حذف المجموعة',()=>wrap.remove(),'a-danger'));
    const limits=node('div','a-fields');limits.append(labeled('الحد الأدنى للاختيار',min),labeled('الحد الأعلى للاختيار',max));
    const choices=node('div');for(const o of g.options||[])optionRow(choices,o);
    wrap.append(head,limits,node('h4','','الخيارات'),choices,action('+ خيار',()=>optionRow(choices)));list.append(wrap);
    wrap._collect=()=>({...g,id:wrap.dataset.id,name:name.value.trim(),min:Number(min.value),max:Number(max.value),options:[...choices.children].map(x=>x._collect())});
  }
  function editProduct(p){
    kind='product';editing=p;$('edit-title').textContent=p?'تعديل المنتج':'إضافة منتج';fields.replaceChildren();
    const base=p||{id:id(),categoryId:catalog.categories[0]?.id||'',name:'',nameEn:'',description:'',ingredients:[],basePrice:null,priceNote:'',images:[],origins:[],optionGroups:[],available:true,featured:false,requiresOrigin:false};
    if(!catalog.categories.length){message('أضف قسماً أولاً.',true);return;}
    const layout=node('div','a-fields'),name=input(base.name),category=make('select'),desc=make('textarea',{value:base.description||''}),price=input(base.basePrice,'number','اتركه فارغاً إذا كان حسب المحصول');
    name.required=true;name.maxLength=140;desc.maxLength=1000;price.min='0';price.max='100000000';price.step='1';
    for(const c of catalog.categories){const o=make('option',{value:c.id,textContent:c.name});o.selected=c.id===base.categoryId;category.append(o);}
    const [availableLabel,available]=checkbox('متوفر للزبائن',base.available),[originLabel,requiredOrigin]=checkbox('يجب اختيار المحصول قبل الإضافة للسلة',base.requiresOrigin);
    layout.append(labeled('اسم المنتج',name),labeled('القسم',category),labeled('الوصف والمعلومات',desc,'a-span'),labeled('السعر الأساسي بالدينار',price),availableLabel,originLabel);fields.append(layout);
    const photo=node('div','a-sub');photo.append(node('h3','','صورة المنتج'));
    const preview=make('img',{className:'a-photo-preview',alt:'معاينة صورة المنتج',src:base.images?.[0]||'assets/logo.svg'});photo.append(preview);
    const file=make('input',{type:'file',accept:'image/png,image/jpeg,image/webp'});photo.append(labeled('اختر صورة لقصها (نسبة 4:3)',file));
    const crop=node('div','a-crop');crop.hidden=true;
    const canvas=make('canvas',{width:800,height:600}),zoom=make('input',{type:'range',min:'1',max:'3',step:'0.01',value:'1'}),controls=node('div','a-crop-controls');
    controls.append(labeled('تكبير الصورة',zoom),action('قص ورفع الصورة',upload));crop.append(canvas,controls);photo.append(crop);
    const removePhoto=action('إزالة الصورة',()=>{photo._image='';preview.src='assets/logo.svg';crop.hidden=true;});photo.append(removePhoto,node('p','a-help','حرّك الصورة داخل الإطار ثم كبّرها عند الحاجة. تحفظ الصورة بصيغة WebP.'));fields.append(photo);
    let bitmap,offsetX=0,offsetY=0,drag=null;photo._image=base.images?.[0]||'';
    file.addEventListener('change',async()=>{
      if(!file.files?.[0])return;
      if(file.files[0].size>12*1024*1024){message('اختر صورة أصغر من 12 ميغابايت',true);return;}
      try{bitmap=await createImageBitmap(file.files[0]);offsetX=offsetY=0;zoom.value='1';crop.hidden=false;draw();}
      catch{message('تعذر فتح هذه الصورة',true);}
    });
    function draw(){
      if(!bitmap)return;
      const ctx=canvas.getContext('2d'),scale=Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height)*Number(zoom.value);
      const w=bitmap.width*scale,h=bitmap.height*scale;
      offsetX=Math.max(-(w-canvas.width)/2,Math.min((w-canvas.width)/2,offsetX));
      offsetY=Math.max(-(h-canvas.height)/2,Math.min((h-canvas.height)/2,offsetY));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,(canvas.width-w)/2+offsetX,(canvas.height-h)/2+offsetY,w,h);
    }
    zoom.oninput=draw;
    canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{if(!drag)return;const rect=canvas.getBoundingClientRect();offsetX+=(e.clientX-drag.x)*canvas.width/rect.width;offsetY+=(e.clientY-drag.y)*canvas.height/rect.height;drag={x:e.clientX,y:e.clientY};draw();};
    canvas.onpointerup=()=>{drag=null;};
    async function upload(){
      if(!bitmap){message('اختر صورة أولاً.',true);return;}
      draw();let quality=.8,data=canvas.toDataURL('image/webp',quality);
      while(data.length>460000&&quality>.35){quality-=.1;data=canvas.toDataURL('image/webp',quality);}
      if(data.length>460000){message('الصورة كبيرة؛ جرّب صورة أصغر.',true);return;}
      const b=controls.querySelector('button');b.disabled=true;b.textContent='جارٍ رفع الصورة…';
      try{const result=await api('upload',{data});photo._image=result.url;preview.src=result.url;crop.hidden=true;message('تم رفع الصورة. احفظ المنتج ثم احفظ القائمة لتظهر للزبائن.');}
      catch(e){message(e.message,true);}finally{b.disabled=false;b.textContent='قص ورفع الصورة';}
    }
    const origins=section('المحاصيل وأسعارها',()=>originRow(originRows)),originRows=node('div');
    for(const o of base.origins||[])originRow(originRows,o);origins.append(originRows);fields.append(origins);
    const groups=section('مجموعات الخيارات والإضافات',()=>groupRow(groupRows)),groupRows=node('div');
    for(const g of base.optionGroups||[])groupRow(groupRows,g);groups.append(groupRows);fields.append(groups);
    fields._collect=()=>{
      const next={...base,name:name.value.trim(),categoryId:category.value,description:desc.value.trim(),basePrice:price.value===''?null:Number(price.value),available:available.checked,requiresOrigin:requiredOrigin.checked,images:photo._image?[photo._image]:[],origins:[...originRows.children].map(x=>x._collect()),optionGroups:[...groupRows.children].map(x=>x._collect()),sortOrder:base.sortOrder??catalog.products.filter(x=>x.categoryId===category.value).length};
      if(next.basePrice===null&&!next.requiresOrigin)throw Error('حدد السعر الأساسي أو فعّل اختيار المحصول مع سعره.');
      if(next.requiresOrigin&&!next.origins.length)throw Error('أضف محصولاً أو ألغِ إجبار اختيار المحصول.');
      for(const g of next.optionGroups)if(g.max<g.min||g.max>g.options.length)throw Error('حدود الخيارات في «'+g.name+'» غير صالحة.');
      return next;
    };
    dialog.showModal();name.focus();
  }
  $('edit-form').addEventListener('submit',e=>{
    e.preventDefault();
    try{
      const value=fields._collect();
      if(kind==='category'){
        if(catalog.categories.some(c=>c!==editing&&c.name===value.name))throw Error('اسم القسم موجود مسبقاً.');
        if(editing)editing.name=value.name;else catalog.categories.push({id:id(),name:value.name,art:'assets/logo.svg'});
      }else{
        if(editing)Object.assign(editing,value);else catalog.products.push(value);
      }
      dialog.close();changed();message('جارٍ نشر التعديل في القائمة…');
    }catch(err){message(err.message,true);}
  });
  refresh();
})();

