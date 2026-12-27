"""Host checks: provenance, deterministic output, unsupported-rule rejection."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('export_web_pack',HERE/'export_web_pack.py')
pack=importlib.util.module_from_spec(spec)
spec.loader.exec_module(pack)
REPO=HERE.parents[1]
TEMPLATE="""const NAMES=['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea','Votri Valley'];
const REGION_MASCOTS=Object.freeze([150,249,385,488,646,718,800,890,1024,384]);
const GEN_BOUNDS=[[1,151],[152,251],[252,386],[387,493],[494,649],[650,721],[722,809],[810,905],[906,1025]];
const THEMES=Object.freeze([null,'ground','water','ice','steel','rock','bug','fighting','fire','dragon']);
const SEAL_SECONDS=15*60; const FINAL_BOSS_SECONDS=30*60;
Math.random()>=.15?localEpic(run.index):null;
Math.round((final?62000:28000)+run.index*(final?14000:8000));
Math.max((final?43:24)+run.index*4,Number(source.dmg)||0);
"""


class PortPackTests(unittest.TestCase):
    def test_source_hash_is_cross_platform_without_ignoring_content(self):
        value=TEMPLATE
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/'lf.js',Path(d)/'crlf.js'
            a.write_bytes(value.encode('utf8'));b.write_bytes(value.replace('\n','\r\n').encode('utf8'))
            self.assertEqual(pack.build(a,pack.SOURCE),pack.build(b,pack.SOURCE))
            b.write_bytes((value+'\n// content changed\n').encode('utf8'))
            self.assertNotEqual(pack.build(a,pack.SOURCE)['sourceSha256'],pack.build(b,pack.SOURCE)['sourceSha256'])

    def test_schema_and_actual_compiled_values(self):
        data=json.loads((REPO/'data/3ds-native/regions-v1.json').read_text(encoding='utf8'))
        self.assertEqual(data['sourceCommit'],pack.SOURCE)
        self.assertEqual(len(data['regions']),10)
        for i,r in enumerate(data['regions']):
            self.assertEqual(r['id'],i)
            self.assertEqual(r['nativeIntegrated'],i<10)
            self.assertTrue(r['dexMin']<=r['mascot']<=r['dexMax'])
            self.assertEqual(r['legendaryBasisPoints'],1500)
            self.assertEqual((r['badgeAt'],r['finalAt']),(900,1800))
        self.assertEqual((REPO/'data/3ds-native/pkmsvv_web_regions.h').read_text(),pack.header(data))

    def test_rejects_changed_rules_not_silent_defaults(self):
        template=TEMPLATE
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'region.js';p.write_text(template)
            self.assertEqual(pack.build(p)['regions'][5]['finalHp'],132000)
            for a,b in [('>=.15','>=.30'),('28000','29000'),('15*60','14*60'),('[906,1025]','[906,1024]')]:
                p.write_text(template.replace(a,b))
                with self.assertRaises(ValueError):pack.build(p)

    def test_cia_version(self):
        import runpy,struct,tempfile,os
        cia=runpy.run_path(str(REPO/'tools/3ds-native/cia_version.py'))
        d=bytearray(0x4000);struct.pack_into('<IHHIII',d,0,0x2020,0,0,0xA00,0x350,0xB34)
        t=0x2040+0xA00;m=t+0x380
        for o in(t,m):struct.pack_into('>I',d,o,0x10004)
        d[t+0x1DC:t+0x1E4]=d[m+0x18C:m+0x194]=bytes.fromhex('000400000f5b1400')
        with tempfile.TemporaryDirectory() as td:
            p=os.path.join(td,'a.cia')
            for v in(1024,9475,9600,9728,65535):
                open(p,'wb').write(d);cia['write'](p,v)
                self.assertEqual(cia['read'](p),[v,v])
                got=open(p,'rb').read()
                self.assertLessEqual({i for i in range(len(d)) if got[i]!=d[i]},{t+0x1E6,t+0x1E7,m+0x1DC,m+0x1DD})

    def test_release_numbers(self):
        """The CIA title version rule; test_native100.cpp checks the same values in the game."""
        import runpy
        r=runpy.run_path(str(REPO/'tools/3ds-native/release_serial.py'))
        version=lambda tag:r['title_version'](r['serial'](tag))
        self.assertEqual(version('pkmsvv-beta-4002003-df9369a47ecb'),9475)
        self.assertEqual(version('v3.0.0'),1024)
        tags=['v3.0.0','pkmsvv-beta-3000058-a','v4.0.0','v4.1.1','v4.2.0','pkmsvv-beta-4002003-a','v4.10.0','v5.0.0','v9.63.127']
        self.assertEqual(sorted({version(t) for t in tags}),[version(t) for t in tags])
        # The game's version is the first one in the changelog, and only that release may carry the 3DS files.
        import subprocess,sys
        tool=str(REPO/'tools/3ds-native/release_serial.py')
        run=lambda *a:subprocess.run([sys.executable,tool,*a],capture_output=True,text=True)
        now=run('--ported').stdout.strip()
        self.assertEqual(run('pkmsvv-beta-%s-abc'%now).stdout.strip(),now)
        self.assertNotEqual(run('pkmsvv-beta-%d-abc'%(int(now)+1)).returncode,0)
        subprocess.run([sys.executable,str(REPO/'tools/3ds-native/gen_release.py'),'--check'],check=True)
        for bad in (2999999,3064000,4002128):self.assertIsNone(r['title_version'](bad))


if __name__=='__main__':
    unittest.main()
