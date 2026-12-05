# Authoring only. Requires fontTools + Brotli. Uses exact pinned local source fonts; no network.
from pathlib import Path
import json, hashlib, shutil, fontTools
from fontTools import subset
from fontTools.ttLib import TTFont
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist/locale-audit/fonts-source');out=Path('assets/fonts');out.mkdir(parents=True,exist_ok=True)
inv=json.loads(Path('dist/locale-audit/inventory.json').read_text(encoding='utf-8'))
extras=Path('src/locales/curated-ui.json').read_text(encoding='utf-8')+Path('src/locales/regional-display-names.json').read_text(encoding='utf-8')+Path('src/pkmsvv-support-settings.js').read_text(encoding='utf-8')
records=[]
for code,lang in [('sc','zh-Hans'),('tc','zh-Hant')]:
 text=''.join(inv['dictionaries'][lang].values())+''.join(json.loads(Path('dist/locale-drafts',lang+'.json').read_text(encoding='utf-8'))['strings'].values())+extras+''.join(json.loads(Path('src/locales',lang+'.json').read_text(encoding='utf-8')).values())
 chars=set(map(ord,text))|set(range(32,127))
 source_meta=next(x for x in json.loads((out/'pkmsvv-cjk-provenance.json').read_text(encoding='utf-8'))['fonts'] if x['lang']==code)
 assert hashlib.sha256((root/source_meta['file']).read_bytes()).hexdigest()==source_meta['sha256'],'Unapproved font source'
 font=TTFont(root/source_meta['file'],recalcTimestamp=False)
 family='PKMSVV CJK '+code.upper()
 for row in font['name'].names:
  if row.nameID in (1,4,6,16,17):
   value=family if row.nameID in (1,16) else 'Regular' if row.nameID==17 else family+' Regular' if row.nameID==4 else 'PKMSVVCJK'+code.upper()+'-Regular'
   row.string=value.encode(row.getEncoding(),errors='replace')
 options=subset.Options();options.flavor='woff2';options.recalc_timestamp=False;options.layout_features=['*'];options.name_IDs=['*'];options.name_legacy=True
 sub=subset.Subsetter(options=options);sub.populate(unicodes=chars);sub.subset(font);font.flavor='woff2'
 target=out/('pkmsvv-cjk-'+code+'.woff2');font.save(target)
 source_meta={k:source_meta[k] for k in ['lang','file','url','sha256','bytes']}
 missing_cjk=sorted(c for c in chars if 0x3400<=c<=0x9fff and c not in font.getBestCmap())
 assert not missing_cjk,'Missing CJK glyphs: '+repr(missing_cjk)
 source_meta.update({'projectPackSha256':hashlib.sha256(Path('src/locales',lang+'.json').read_bytes()).hexdigest(),'missingCJK':missing_cjk})
 records.append({**source_meta,'subsetFile':target.name,'subsetSha256':hashlib.sha256(target.read_bytes()).hexdigest(),'subsetBytes':target.stat().st_size,'family':family,'unicodeCount':len(font.getBestCmap()),'fontTools':fontTools.__version__})
shutil.copyfile(root/'LICENSE.txt',out/'NOTO-CJK-OFL.txt')
(out/'pkmsvv-cjk-provenance.json').write_text(json.dumps({'purpose':'Offline CJK UI glyph subsets; modified font family names','license':'SIL Open Font License 1.1','licenseFile':'NOTO-CJK-OFL.txt','fonts':records},indent=2)+'\n',encoding='utf-8')
print(json.dumps([{k:r[k] for k in ['family','subsetBytes','unicodeCount']} for r in records]))
