(() => {
  'use strict';
  const $=id=>document.getElementById(id), node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const make=(tag,attrs={})=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n[k]=v;return n;};
  const action=(text,fn,cls='')=>{const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
  const id=()=>crypto.randomUUID(), money=n=>n===null?'????? ??? ????':new Intl.NumberFormat('en-IQ').format(n)+' ?.?';
  let catalog,version,editing,kind,dirty=false,noticeTimer,demo=false;
  function message(text,error=false){const n=$('notice');n.textContent=text;n.classList.toggle('error',error);n.hidden=false;clearTimeout(noticeTimer);if(!error)noticeTimer=setTimeout(()=>n.hidden=true,5000);}
  async function api(actionName,extra={}) {
    if(demo){
      if(actionName==='save'){
        try{localStorage.setItem('piala-demo-catalog',JSON.stringify(extra.catalog));}
        catch{throw Error('?????? ????? ???????. ???? ??? ????? ?? ?????? ????? ????.');}
        return {ok:true,version:extra.version+1};
      }
      if(actionName==='upload')return {url:extra.data};
      throw Error('??? ?????? ????? ?????? ?????? GitHub Pages ???? ?????? ????? ???.');
    }
    let response;
    try {response=await fetch('api/admin',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:actionName,...extra})});}
    catch {throw Error('???? ??????? ???????. ???? ?? ??? Cloudflare Pages ???? D1.');}
    const result=await response.json().catch(()=>({error:'??????? ??? ????? ?? ??????'}));
    if(!response.ok)throw Error(result.error||'???? ??? ?????????');
    return result;
  }
  async function refresh(){
    try {
      const response=await fetch('api/admin',{cache:'no-store'});
      if(response.status===404){await preview();return;}
      const status=await response.json();
      if(status.error)throw Error(status.error);
      $('setup-label').hidden=status.ready;
      $('auth-title').textContent=status.ready?'???? ???????':'????? ???????';
      $('auth-hint').textContent=status.ready?'???? ????? ????? ?????? ???????.':'???? ??? ??????? ???? ????? ?? Cloudflare ?? ???? ??? ???? ?? 6 ??? 12 ?????.';
      $('auth-submit').textContent=status.ready?'????':'????? ???? ???????';
      if(status.authenticated){
        const r=await fetch('api/catalog',{cache:'no-store'});
        if(!r.ok)throw Error('???? ????? ??????? ?? ????? ????????');
        const data=await r.json();version=data.version;catalog={categories:data.categories,products:data.products};
        dirty=false;$('auth-panel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;render();
      } else {$('auth-panel').hidden=false;$('dashboard').hidden=true;$('logout').hidden=true;}
    }catch(e){message(e.message,true);}
  }
  async function preview(){
    demo=true;
    const script=document.createElement('script');script.src='products.js';
    await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script);});
    try{
      const saved=JSON.parse(localStorage.getItem('piala-demo-catalog')||'null');
      catalog=saved && Array.isArray(saved.categories) && Array.isArray(saved.products)?saved:structuredClone(window.PIALA_CATALOG);
    }catch{catalog=structuredClone(window.PIALA_CATALOG);}
    version=1;dirty=false;
    $('auth-panel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=true;
    document.querySelector('[data-tab="settings"]').hidden=true;
    $('save').textContent='??? ???????? ??? ??? ??????';
    document.querySelector('.a-heading p').textContent='??? ?????? GitHub Pages. ????????? ????? ?? ??? ??????? ??? ????? ?? ?????? ??? ??? ??????.';
    message('??? ????????: ?? ???? ??? ???? ?? ??? ????? ??????? ??? GitHub Pages.');
    render();
  }
  $('auth-form').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('auth-submit');b.disabled=true;
    try{await api($('setup-label').hidden?'login':'setup',{pin:$('pin').value,setupToken:$('setup-token').value});$('pin').value='';$('setup-token').value='';await refresh();}
    catch(err){message(err.message,true);}finally{b.disabled=false;}
  });
  $('logout').addEventListener('click',async()=>{try{await api('logout');await refresh();}catch(e){message(e.message,true);}});
  $('pin-form').addEventListener('submit',async e=>{
    e.preventDefault();const form=e.target;
    try{await api('changePin',{oldPin:form.elements.namedItem('oldPin').value,newPin:form.elements.namedItem('newPin').value});form.reset();message('?? ????? ????? ?????? ??????? ???????.');}
    catch(err){message(err.message,true);}
  });
  document.querySelectorAll('.a-tab').forEach(tab=>tab.addEventListener('click',()=>{
    document.querySelectorAll('.a-tab').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));
    for(const name of ['products','categories','settings'])$(name+'-panel').hidden=tab.dataset.tab!==name;
  }));
  function render(){
    const cats=$('category-list'),prods=$('product-list');cats.replaceChildren();prods.replaceChildren();
    for(const c of catalog.categories){
      const row=node('article','a-row'),main=node('div','a-row-main'),info=node('div');info.append(node('strong','',c.name),node('small','',catalog.products.filter(p=>p.categoryId===c.id).length+' ????'));main.append(info);
      const controls=node('div','a-row-actions');controls.append(action('?????',()=>editCategory(c)),action('???',()=>removeCategory(c),'a-danger'));row.append(main,controls);cats.append(row);
    }
    for(const p of catalog.products){
      const row=node('article','a-row'),main=node('div','a-row-main'),info=node('div');
      if(p.images?.[0])main.append(make('img',{src:p.images[0],alt:''}));
      info.append(node('strong','',p.name),node('small','',(catalog.categories.find(c=>c.id===p.categoryId)?.name||'')+' � '+(p.requiresOrigin?'??? ??? ???????':money(p.basePrice))));
      if(!p.available)info.append(node('small','a-status-unavailable','??? ?????'));
      main.append(info);const controls=node('div','a-row-actions');
      controls.append(action('?????',()=>editProduct(p)),action(p.available?'?????':'?????',()=>{p.available=!p.available;changed();},''),
        action('???',()=>{if(confirm('??? �'+p.name+'� ?? ????????')){catalog.products=catalog.products.filter(x=>x.id!==p.id);changed();}},'a-danger'));
      row.append(main,controls);prods.append(row);
    }
    $('save').textContent=demo?(dirty?'??? ???????? ??? ??? ?????? ':'??? ???????? ??? ??? ??????'):(dirty?'??? ????????? ':'??? ?????????');
  }
  const changed=()=>{dirty=true;render();};
  $('save').addEventListener('click',async()=>{
    const b=$('save');b.disabled=true;
    try{const r=await api('save',{version,catalog});version=r.version;dirty=false;render();message(demo?'????? ???????? ?? ??? ???????. ???? ?????? ??? ??? ??????.':'????? ???????. ????? ????????? ??? ????? ???? ??????.');}
    catch(e){message(e.message,true);}finally{b.disabled=false;}
  });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  $('add-category').addEventListener('click',()=>editCategory(null));
  $('add-product').addEventListener('click',()=>editProduct(null));
  function removeCategory(c){
    if(catalog.products.some(p=>p.categoryId===c.id)){message('???? ?????? ????? ?? ?????? ?????.',true);return;}
    if(confirm('??? ??? �'+c.name+'�?')){catalog.categories=catalog.categories.filter(x=>x.id!==c.id);changed();}
  }
  const dialog=$('edit-dialog'),fields=$('edit-fields');
  $('close-dialog').onclick=$('cancel-dialog').onclick=()=>dialog.close();
  function labeled(title,control,cls=''){const label=node('label',cls,title);label.append(control);return label;}
  const input=(value='',type='text',placeholder='')=>make('input',{type,value:String(value??''),placeholder});
  const checkbox=(text,checked)=>{const label=node('label','a-check',text),box=make('input',{type:'checkbox',checked:!!checked});label.prepend(box);return [label,box];};
  const section=(title,add)=>{const wrap=node('div','a-sub'),head=node('div','a-sub-head');head.append(node('h3','',title),action('+ ?????',add));wrap.append(head);return wrap;};
  function editCategory(c){
    kind='category';editing=c;$('edit-title').textContent=c?'????? ?????':'????? ???';fields.replaceChildren();
    const name=input(c?.name||'');name.required=true;name.maxLength=100;fields.append(labeled('??? ?????',name));
    fields.append(node('p','a-help','???????? ?? ????? ????? ???? ????? ??????.'));fields._collect=()=>({name:name.value.trim()});dialog.showModal();name.focus();
  }
  function originRow(list,o={}){
    const row=node('div','a-entry');row.dataset.id=o.id||id();
    const name=input(o.name||'');name.required=true;name.placeholder='???????';
    const price=input(o.price,'number','????? ????????');price.min='0';price.step='1';price.max='100000000';
    const remove=action('x',()=>row.remove());remove.setAttribute('aria-label','??? ???????');
    row.append(labeled('???????',name),labeled('????? ??????',price),remove);list.append(row);
    row._collect=()=>({...o,id:row.dataset.id,name:name.value.trim(),price:price.value===''?null:Number(price.value),available:true,images:o.images||[],tastingNotes:o.tastingNotes||[]});
  }
  function optionRow(list,o={}){
    const row=node('div','a-entry');row.dataset.id=o.id||id();
    const name=input(o.name||'');name.required=true;name.placeholder='??????';
    const price=input(o.price??0,'number','????? ?????');price.min='0';price.step='1';price.max='100000000';price.required=true;
    const remove=action('x',()=>row.remove());remove.setAttribute('aria-label','??? ??????');
    row.append(labeled('??????',name),labeled('??????? ????????',price),remove);list.append(row);
    row._collect=()=>({...o,id:row.dataset.id,name:name.value.trim(),price:Number(price.value),available:true});
  }
  function groupRow(list,g={}){
    const wrap=node('div','a-group');wrap.dataset.id=g.id||id();
    const name=input(g.name||'');name.required=true;name.placeholder='??????';
    const min=input(g.min??0,'number'),max=input(g.max??1,'number');min.min=max.min='0';min.step=max.step='1';min.required=max.required=true;
    const head=node('div','a-sub-head');head.append(labeled('??? ????????',name),action('??? ????????',()=>wrap.remove(),'a-danger'));
    const limits=node('div','a-fields');limits.append(labeled('???? ?????? ????????',min),labeled('???? ?????? ????????',max));
    const choices=node('div');for(const o of g.options||[])optionRow(choices,o);
    wrap.append(head,limits,node('h4','','????????'),choices,action('+ ????',()=>optionRow(choices)));list.append(wrap);
    wrap._collect=()=>({...g,id:wrap.dataset.id,name:name.value.trim(),min:Number(min.value),max:Number(max.value),options:[...choices.children].map(x=>x._collect())});
  }
  function editProduct(p){
    kind='product';editing=p;$('edit-title').textContent=p?'????? ??????':'????? ????';fields.replaceChildren();
    const base=p||{id:id(),categoryId:catalog.categories[0]?.id||'',name:'',description:'',basePrice:null,images:[],origins:[],optionGroups:[],available:true,requiresOrigin:false};
    if(!catalog.categories.length){message('??? ????? ?????.',true);return;}
    const layout=node('div','a-fields'),name=input(base.name),category=make('select'),desc=make('textarea',{value:base.description||''}),price=input(base.basePrice,'number','????? ?????? ??? ??? ??? ???????');
    name.required=true;name.maxLength=140;desc.maxLength=1000;price.min='0';price.max='100000000';price.step='1';
    for(const c of catalog.categories){const o=make('option',{value:c.id,textContent:c.name});o.selected=c.id===base.categoryId;category.append(o);}
    const [availableLabel,available]=checkbox('????? ???????',base.available),[originLabel,requiredOrigin]=checkbox('??? ?????? ??????? ??? ??????? ?????',base.requiresOrigin);
    layout.append(labeled('??? ??????',name),labeled('?????',category),labeled('????? ??????????',desc,'a-span'),labeled('????? ??????? ????????',price),availableLabel,originLabel);fields.append(layout);
    const photo=node('div','a-sub');photo.append(node('h3','','???? ??????'));
    const preview=make('img',{className:'a-photo-preview',alt:'?????? ???? ??????',src:base.images?.[0]||'assets/logo.svg'});photo.append(preview);
    const file=make('input',{type:'file',accept:'image/png,image/jpeg,image/webp'});photo.append(labeled('???? ???? ????? (???? 4:3)',file));
    const crop=node('div','a-crop');crop.hidden=true;
    const canvas=make('canvas',{width:800,height:600}),zoom=make('input',{type:'range',min:'1',max:'3',step:'0.01',value:'1'}),controls=node('div','a-crop-controls');
    controls.append(labeled('????? ??????',zoom),action('?? ???? ??????',upload));crop.append(canvas,controls);photo.append(crop);
    const removePhoto=action('????? ??????',()=>{photo._image='';preview.src='assets/logo.svg';crop.hidden=true;});photo.append(removePhoto,node('p','a-help','???? ?????? ???? ?????? ?? ?????? ??? ??????. ???? ?????? ????? WebP.'));fields.append(photo);
    let bitmap,offsetX=0,offsetY=0,drag=null;photo._image=base.images?.[0]||'';
    file.addEventListener('change',async()=>{
      if(!file.files?.[0])return;
      if(file.files[0].size>12*1024*1024){message('???? ???? ???? ?? 12 ????????',true);return;}
      try{bitmap=await createImageBitmap(file.files[0]);offsetX=offsetY=0;zoom.value='1';crop.hidden=false;draw();}
      catch{message('???? ??? ??? ??????',true);}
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
      if(!bitmap){message('???? ???? ?????.',true);return;}
      draw();let quality=.8,data=canvas.toDataURL('image/webp',quality);
      while(data.length>460000&&quality>.35){quality-=.1;data=canvas.toDataURL('image/webp',quality);}
      if(data.length>460000){message('?????? ?????? ???? ???? ????.',true);return;}
      const b=controls.querySelector('button');b.disabled=true;b.textContent='???? ??? ??????.';
      try{const result=await api('upload',{data});photo._image=result.url;preview.src=result.url;crop.hidden=true;message('?? ??? ??????. ???? ?????? ?? ???? ??????? ????? ???????.');}
      catch(e){message(e.message,true);}finally{b.disabled=false;b.textContent='?? ???? ??????';}
    }
    const origins=section('???????? ????????',()=>originRow(originRows)),originRows=node('div');
    for(const o of base.origins||[])originRow(originRows,o);origins.append(originRows);fields.append(origins);
    const groups=section('??????? ???????? ?????????',()=>groupRow(groupRows)),groupRows=node('div');
    for(const g of base.optionGroups||[])groupRow(groupRows,g);groups.append(groupRows);fields.append(groups);
    fields._collect=()=>{
      const next={...base,name:name.value.trim(),categoryId:category.value,description:desc.value.trim(),basePrice:price.value===''?null:Number(price.value),available:available.checked,requiresOrigin:requiredOrigin.checked,images:photo._image?[photo._image]:[],origins:[...originRows.children].map(x=>x._collect()),optionGroups:[...groupRows.children].map(x=>x._collect()),sortOrder:base.sortOrder??catalog.products.filter(x=>x.categoryId===category.value).length};
      if(next.requiresOrigin&&!next.origins.length)throw Error('??? ??????? ?? ???? ????? ?????? ???????.');
      for(const g of next.optionGroups)if(g.max<g.min||g.max>g.options.length)throw Error('???? ???????? ?? �'+g.name+'� ??? ?????.');
      return next;
    };
    dialog.showModal();name.focus();
  }
  $('edit-form').addEventListener('submit',e=>{
    e.preventDefault();
    try{
      const value=fields._collect();
      if(kind==='category'){
        if(catalog.categories.some(c=>c!==editing&&c.name===value.name))throw Error('??? ????? ????? ??????.');
        if(editing)editing.name=value.name;else catalog.categories.push({id:id(),name:value.name,art:'assets/logo.svg'});
      }else{
        if(editing)Object.assign(editing,value);else catalog.products.push(value);
      }
      dialog.close();changed();message('??????? ????. ???? �??? ?????????� ????? ?? ???????.');
    }catch(err){message(err.message,true);}
  });
  refresh();
})();

