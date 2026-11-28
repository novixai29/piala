/* Pure pricing and validated local storage. Prices are always read from current catalog. */
(() => {
  'use strict';
  const key='piala-cart-v1', products=window.PIALA_CATALOG.products;
  const product=id=>products.find(p=>p.id===id);
  const priceOK=n=>Number.isSafeInteger(n)&&n>=0;
  const money=n=>new Intl.NumberFormat('en-IQ').format(n)+' د.ع';
  const signature=l=>JSON.stringify([l.productId,l.originId||'',Object.keys(l.options||{}).sort().map(k=>[k,[...l.options[k]].sort()])]);
  function validate(line){
    const p=product(line?.productId); if(!p?.available)return {error:'المنتج غير متوفر'};
    const origin=p.origins.find(o=>o.id===line.originId&&o.available&&priceOK(o.price));
    if((p.requiresOrigin||line.originId)&&!origin)return {error:'اختر محصولاً متوفراً بسعر محدد'};
    let unit=origin?origin.price:p.basePrice;
    if(!priceOK(unit))return {error:'السعر غير محدد، اسأل الكاشير'};
    const options={}, names=[];
    for(const g of p.optionGroups){
      const chosen=line.options?.[g.id]||[];
      if(!Array.isArray(chosen))return {error:'خيارات غير صالحة'};
      const unique=[...new Set(chosen)];
      if(unique.length<g.min||unique.length>g.max)return {error:'تحقق من اختيار '+g.name};
      for(const id of unique){const o=g.options.find(x=>x.id===id&&x.available&&priceOK(x.price));if(!o)return {error:'خيار غير متوفر'};unit+=o.price;names.push(o.name);}
      if(unique.length)options[g.id]=unique.sort();
    }
    if(Object.keys(line.options||{}).some(k=>!p.optionGroups.some(g=>g.id===k)))return {error:'تغيرت خيارات المنتج'};
    const qty=line.qty;
    if(!Number.isSafeInteger(qty)||qty<1||qty>99||!priceOK(unit)||!priceOK(unit*qty))return {error:'الكمية أو السعر غير صالح'};
    return {product:p,origin,unit,total:unit*qty,names,line:{productId:p.id,originId:origin?.id||'',options,qty,unit}};
  }
  let lines=[], notices=[];
  try{const saved=JSON.parse(localStorage.getItem(key)||'[]'); if(Array.isArray(saved))for(const l of saved){const r=validate(l);if(r.error)notices.push((product(l?.productId)?.name||'منتج')+': '+r.error+' — أزيل من السلة');else{if(l.unit!==r.unit)notices.push(r.product.name+': تم تحديث السعر');lines.push(r.line);}}}catch{notices.push('تعذر استرجاع السلة المحفوظة');}
  function persist(){try{localStorage.setItem(key,JSON.stringify(lines));}catch{if(!notices.includes('التخزين المحلي غير متاح'))notices.push('التخزين المحلي غير متاح');}document.dispatchEvent(new Event('piala:cart'));}
  function add(l,editIndex=null){const r=validate(l);if(r.error)return r;const copy=lines.slice();if(editIndex!==null)copy.splice(editIndex,1);const i=copy.findIndex(x=>signature(x)===signature(r.line));if(i>=0){const merged=validate({...copy[i],qty:copy[i].qty+r.line.qty});if(merged.error)return merged;copy[i]=merged.line;}else copy.push(r.line);lines=copy;persist();return r;}
  function quantity(i,qty){const r=validate({...lines[i],qty});if(r.error)return r;lines[i]=r.line;persist();return r;}
  window.PialaCart={validate,add,quantity,remove:i=>{lines.splice(i,1);persist();},clear:()=>{lines=[];persist();},get lines(){return lines.map(validate).filter(r=>!r.error);},get count(){return this.lines.reduce((a,r)=>a+r.line.qty,0);},get total(){return this.lines.reduce((a,l)=>a+l.total,0);},get notices(){return notices.slice();},money,priceOK};
  persist();
})();


