(() => {
'use strict';
const {categories,products}=window.PIALA_CATALOG,C=window.PialaCart;
const $=id=>document.getElementById(id), el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,fn,cls='p-btn')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const getCat=p=>categories.find(c=>c.id===p.categoryId);
const priceLabel=p=>{const ps=p.origins.filter(o=>o.available&&C.priceOK(o.price)).map(o=>o.price);if(p.requiresOrigin)return ps.length?'يبدأ من '+C.money(Math.min(...ps)):(p.priceNote||'السعر حسب المحصول');return C.priceOK(p.basePrice)?C.money(p.basePrice):p.priceNote||'اسأل الكاشير';};
function art(p,src){const f=el('div','p-art'+(src?' p-photo':'')), img=el('img');img.alt=src?p.name:'';img.loading='lazy';img.decoding='async';img.src=src||(getCat(p)?.art||'assets/logo.svg');const hint=el('span','p-art-label','رسم توضيحي');if(src)hint.hidden=true;img.addEventListener('error',()=>{if(!f.classList.contains('p-photo'))return;f.classList.remove('p-photo');img.src=getCat(p)?.art||'assets/logo.svg';img.alt='';hint.hidden=false;});f.append(img,hint);return f;}
function header(dialog,id,title){dialog.replaceChildren();const h=el('div','p-dialog-head');const t=el('h2','',title);t.id=id;h.append(t,button('×',()=>dialog.close(),'p-close'));h.lastChild.setAttribute('aria-label','إغلاق');dialog.append(h);}
const productDialog=$('product-dialog'),cartDialog=$('cart-dialog');
for(const d of [productDialog,cartDialog]){d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});}
let toastTimer;function toast(text){$('cart-toast').textContent=text;$('cart-toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('cart-toast').classList.remove('show'),3500);}
const grid=document.querySelector('.sheet__grid');grid.classList.add('p-catalog');const sections=new Map();
for(const c of categories){let section=grid.querySelector('[aria-labelledby="c-'+c.id+'"]');if(!section){section=el('section','course');section.setAttribute('aria-labelledby','c-'+c.id);const title=el('h3','course__title');title.id='c-'+c.id;title.append(el('span','course__ar',c.name));section.append(title);}else{section.classList.remove('course--small','course--solo');section.querySelectorAll('.course__list,.course__title .item__lead,.course__title .item__price').forEach(n=>n.remove());section.querySelector('.course__ar').textContent=c.name;}const list=el('div','p-products');section.append(list);grid.append(section);sections.set(c.id,{section,list});}
grid.querySelectorAll('.sheet__stack').forEach(n=>n.remove());
// Very tall visual sections cannot meet the original 15% visibility threshold on small screens.
// Scope the new reveal to cards, leaving hero, pour and original engine untouched.
grid.classList.add('p-card-reveal');
let category='all',search='';const normalize=s=>String(s).toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/چ/g,'ج').replace(/پ/g,'ب').replace(/ى/g,'ي').trim();
const nav=$('category-nav');for(const c of [{id:'all',name:'الكل'},...categories]){const b=button(c.name,()=>{category=c.id;render();},'p-chip');b.dataset.category=c.id;nav.append(b);}
function productCount(id){return C.lines.reduce((total,item)=>total+(item.line.productId===id?item.line.qty:0),0);}
function quickAdd(p){
  if(p.requiresOrigin||p.optionGroups.some(g=>g.min>0)||!C.priceOK(p.basePrice)){openProduct(p);return;}
  const result=C.add({productId:p.id,originId:'',options:{},qty:1});
  if(result.error){openProduct(p);return;}
  toast('أُضيف '+p.name+' إلى اختياراتك');
}
function makeCard(p) {
  const card = el('article', 'p-card');
  card.dataset.product = p.id;
  const detail = button('', () => openProduct(p), 'p-card-detail');
  detail.disabled = !p.available;
  const price = p.available ? priceLabel(p) : 'غير متوفر';
  detail.setAttribute('aria-label', 'عرض تفاصيل ' + p.name + '، ' + price);
  detail.append(art(p, p.images?.[0]));
  const info = el('div', 'p-card-info');
  info.append(el('span', 'p-card-name', p.name));
  if (p.description) info.append(el('span', 'p-card-description', p.description));
  info.append(el('span', 'p-card-price', price));
  detail.append(info);
  card.append(detail);
  if (p.available) {
    const add = button('+', () => quickAdd(p), 'p-card-add');
    add.setAttribute('aria-label', 'إضافة ' + p.name + ' إلى السلة');
    const count = productCount(p.id);
    const badge = el('span', 'p-card-qty', String(count));
    badge.hidden = !count;
    card.append(add, badge);
  } else {
    card.querySelector('.p-art').append(el('span', 'p-unavailable', 'غير متوفر'));
  }
  return card;
}
function render() {
  let count = 0;
  const query = normalize(search);
  for (const c of categories) {
    const {section, list} = sections.get(c.id);
    const matches = products.filter(p => {
      if (p.categoryId !== c.id || (category !== 'all' && category !== c.id)) return false;
      const origins = (p.origins || []).map(o => [o.name, o.country, o.region, o.farm].join(' '));
      return normalize([p.name, p.nameEn, p.description, c.name, ...origins].join(' ')).includes(query);
    }).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    list.replaceChildren(...matches.map(makeCard));
    section.hidden = !matches.length;
    count += matches.length;
  }
for(const b of nav.children){b.setAttribute('aria-pressed',String(b.dataset.category===category));}const countLabel=count===1?'منتج واحد':count===2?'منتجان':count>=3&&count<=10?count+' منتجات':count+' منتج';$('catalog-count').textContent=window.PIALA_DATA_ERROR?'تعذر تحديث القائمة حالياً. يرجى سؤال الكاشير عن الأسعار والتوفر.':count?countLabel:'لا توجد نتائج';}
$('catalog-search').addEventListener('input',e=>{search=e.target.value;render();});$('catalog-tools').hidden=false;render();$('catalog-loading').hidden=true;document.documentElement.classList.remove('catalog-pending');
const menu=$('menu');function syncCart(){ $('cart-count').textContent=C.count;for(const card of grid.querySelectorAll('.p-card[data-product]')){const qty=card.querySelector('.p-card-qty');if(!qty)continue;const amount=productCount(card.dataset.product);qty.textContent=String(amount);qty.hidden=!amount;}if(cartDialog.open)renderCart(); }document.addEventListener('piala:cart',syncCart);syncCart();
function cartVisibility(){const visible=menu.getBoundingClientRect().top<window.innerHeight*.55;$('cart-open').hidden=!visible||!!window.PIALA_DATA_ERROR;}window.addEventListener('scroll',cartVisibility,{passive:true});window.addEventListener('resize',cartVisibility);cartVisibility();$('cart-open').addEventListener('click',()=>{renderCart();cartDialog.showModal();});
function openProduct(p,existing=null,index=null){
header(productDialog,'product-title',p.name);const body=el('div','p-dialog-body p-product-body'),gallery=el('div','p-gallery'),details=el('div','p-product-details');let originId=existing?.originId||'',options=JSON.parse(JSON.stringify(existing?.options||{})),qty=existing?.qty||1,imageIndex=0;let galleryImages=[];
function drawGallery(reset=false){if(reset)imageIndex=0;const o=p.origins.find(x=>x.id===originId);galleryImages=o?.images?.length?o.images:p.images;imageIndex=Math.max(0,Math.min(imageIndex,galleryImages.length-1));gallery.replaceChildren(art(p,galleryImages[imageIndex]));if(galleryImages.length>1){const row=el('div','p-gallery-nav');row.append(button('السابق',()=>{imageIndex=(imageIndex+galleryImages.length-1)%galleryImages.length;drawGallery();},'p-chip'),el('span','',`${imageIndex+1} / ${galleryImages.length}`),button('التالي',()=>{imageIndex=(imageIndex+1)%galleryImages.length;drawGallery();},'p-chip'));gallery.append(row);}}
let start=0;gallery.addEventListener('touchstart',e=>start=e.changedTouches[0].clientX,{passive:true});gallery.addEventListener('touchend',e=>{const diff=e.changedTouches[0].clientX-start;if(galleryImages.length>1&&Math.abs(diff)>45){imageIndex=(imageIndex+(diff>0?1:-1)+galleryImages.length)%galleryImages.length;drawGallery();}},{passive:true});drawGallery();body.append(gallery,details);if(p.description)details.append(el('p','p-description',p.description));if(p.ingredients?.length)details.append(el('p','p-description','المكونات: '+p.ingredients.join(' · ')));
const originMeta=el('p','p-description');
if(p.requiresOrigin||p.origins.length){const fs=el('fieldset','p-fieldset');fs.append(el('legend','','المحصول'+(p.requiresOrigin?' (إجباري)':'')));if(!p.origins.some(o=>o.available&&C.priceOK(o.price)))fs.append(el('p','p-description','المحاصيل والأسعار غير مضافة بعد. يرجى سؤال الكاشير.'));for(const o of p.origins){const label=el('label','p-option'),input=el('input');input.type='radio';input.name='origin';input.value=o.id;input.checked=originId===o.id;input.disabled=!o.available||!C.priceOK(o.price);input.addEventListener('change',()=>{originId=o.id;drawGallery(true);update();});label.append(input,el('span','',o.name),el('span','p-option-price',C.priceOK(o.price)?C.money(o.price):'غير مسعّر'));fs.append(label);}fs.append(originMeta);details.append(fs);}
for(const g of p.optionGroups){const fs=el('fieldset','p-fieldset');fs.append(el('legend','',g.name+(g.min?' (إجباري)':' (اختياري)')));if(g.max===1&&!g.min){const label=el('label','p-option'),input=el('input');input.type='radio';input.name='g-'+g.id;input.checked=!(options[g.id]||[]).length;input.addEventListener('change',()=>{delete options[g.id];update();});label.append(input,el('span','','بدون هذه الإضافة'));fs.append(label);}for(const o of g.options.filter(x=>x.available)){const label=el('label','p-option'),input=el('input');input.type=g.max===1?'radio':'checkbox';input.name='g-'+g.id;input.value=o.id;input.checked=(options[g.id]||[]).includes(o.id);input.addEventListener('change',()=>{if(g.max===1)options[g.id]=[o.id];else{const set=new Set(options[g.id]||[]);input.checked?set.add(o.id):set.delete(o.id);if(set.size>g.max){input.checked=false;return;}options[g.id]=[...set];}update();});label.append(input,el('span','',o.name),el('span','p-option-price',o.price?'+'+C.money(o.price):'بدون تكلفة إضافية'));fs.append(label);}details.append(fs);}
const quantity=el('div','p-quantity'),q=el('output','',String(qty));quantity.append(button('−',()=>{qty=Math.max(1,qty-1);update();},'p-chip'),q,button('+',()=>{qty=Math.min(99,qty+1);update();},'p-chip'));details.append(el('label','p-quantity-label','الكمية'),quantity);
const footer=el('div','p-dialog-foot'),price=el('strong','p-total'),status=el('p','p-status');status.setAttribute('aria-live','polite');const add=button(index===null?'إضافة إلى السلة':'حفظ التعديلات',()=>{const r=C.add({productId:p.id,originId,options,qty},index);if(r.error){status.textContent=r.error;return;}productDialog.close();toast(index===null?'تمت الإضافة إلى السلة':'تم تحديث الطلب');},'p-primary');footer.append(price,status,add);productDialog.append(body,footer);
function update(){const o=p.origins.find(x=>x.id===originId);originMeta.textContent=o?[o.country,o.region,o.farm,o.process,...(o.tastingNotes||[]),o.description].filter(Boolean).join(' · '):'';q.textContent=qty;const r=C.validate({productId:p.id,originId,options,qty});add.disabled=!!r.error;price.textContent=r.error?(o&&C.priceOK(o.price)?C.money(o.price):priceLabel(p)):C.money(r.total);status.textContent=r.error||'سعر الوحدة '+C.money(r.unit);}
update();productDialog.showModal();}
function lineText(r){return [r.origin?.name,...r.names].filter(Boolean).join(' · ');}
function renderCart(){header(cartDialog,'cart-title','سلة اختياراتك');const body=el('div','p-dialog-body');body.append(el('p','p-cart-explain','السلة لتذكّر اختياراتك. اطلب عند الكاشير.'));for(const n of C.notices)body.append(el('p','p-status',n));if(!C.lines.length){const empty=el('div','p-empty');empty.append(el('span','p-empty-mark','◇'),el('h3','','لم تختر شيئاً بعد'),el('p','p-description','أضف ما ترغب به لتتذكره عند الكاشير.'));body.append(empty);}C.lines.forEach((r,i)=>{const row=el('article','p-cart-row');row.append(art(r.product,r.origin?.images?.[0]||r.product.images[0]));const info=el('div','p-cart-info');info.append(el('h3','',r.product.name),el('p','p-description',lineText(r)),el('strong','p-line-total',C.money(r.total)),el('small','p-unit-price',C.money(r.unit)+' للوحدة'));const controls=el('div','p-cart-controls');const minus=button('−',()=>C.quantity(i,r.line.qty-1),'p-chip');minus.disabled=r.line.qty<=1;minus.setAttribute('aria-label','تقليل كمية '+r.product.name);const plus=button('+',()=>C.quantity(i,r.line.qty+1),'p-chip');plus.disabled=r.line.qty>=99;plus.setAttribute('aria-label','زيادة كمية '+r.product.name);controls.append(minus,el('span','p-qty',String(r.line.qty)),plus,button('تعديل',()=>openProduct(r.product,r.line,i),'p-chip'),button('حذف',()=>C.remove(i),'p-chip'));info.append(controls);row.append(info);body.append(row);});const f=el('div','p-dialog-foot');const summary=el('div','p-summary');summary.append(el('span','','الإجمالي'),el('strong','p-total',C.money(C.total)));f.append(summary);if(C.lines.length){f.append(button('متابعة تصفح المنيو',()=>cartDialog.close(),'p-primary'),button('إفراغ القائمة',()=>{if(confirm('هل تريد إفراغ القائمة؟'))C.clear();},'p-btn p-clear'));}cartDialog.append(body,f);}
})();
