// Device preference only. Room state and player profiles never carry the palette.
G.PKMSVVTheme=(()=>{
 const key='pkmsvvTheme';
 const selected=()=>G.Settings.get(key)==='dark'?'dark':'light';
 const labels={
  vi:['Giao diện','Sáng','Tối'],en:['Appearance','Light','Dark'],
  es:['Apariencia','Claro','Oscuro'],fr:['Apparence','Clair','Sombre'],
  it:['Aspetto','Chiaro','Scuro'],'pt-BR':['Aparência','Claro','Escuro'],
  'zh-Hans':['外观','浅色','深色'],'zh-Hant':['外觀','淺色','深色']
 };
 function apply(){
  const value=selected();
  document.documentElement.dataset.pkmsvvTheme=value;
  document.getElementById('v4-desktop-collection').media=value==='dark'?'not all':'all';
  for(const button of document.querySelectorAll('#pkmsvv-theme [data-theme-choice]')){
   const active=button.dataset.themeChoice===value;
   button.setAttribute('aria-pressed',String(active));
   button.classList.toggle('on',active);
  }
 }
 function mount(box){
  const [title,light,dark]=labels[G.I18n.lang]||labels.en;
  const row=document.createElement('div'),label=document.createElement('b');
  row.id='pkmsvv-theme';row.className='set-row';row.setAttribute('role','group');
  row.setAttribute('aria-label',title);row.setAttribute('translate','no');
  label.className='grow';label.textContent=title;row.append(label);
  for(const [value,text] of [['light',light],['dark',dark]]){
   const button=document.createElement('button');
   button.type='button';button.className='chip';button.dataset.themeChoice=value;
   button.textContent=text;
   button.onclick=()=>{if(selected()!==value)G.Settings.set(key,value);};
   row.append(button);
  }
  box.prepend(row);apply();
 }
 G.Settings.on(k=>{if(k===key)apply();});
 apply();
 return {mount};
})();
