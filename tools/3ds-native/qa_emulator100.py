#!/usr/bin/env python3
"""The eight Alpha09.9 scenarios plus Alola and two-boot badge ledger checks."""
import qa_emulator099 as qa

qa.CASES += [
    ('alolagate', ['PKMSVV_REGION04_GATE_BEFORE_PASS', 'PKMSVV_REGION04_GATE_AFTER_PASS',
                   'PKMSVV_REGION04_FINAL_DEFEAT_PASS', 'PKMSVV_PIPELINE099_RUNTIME_PASS region=6',
                   'PKMSVV_REGION09_CAST_PASS', 'PKMSVV_REGION09_BOSS_CFG_PASS', 'PKMSVV_REGION09_LIVE_PASS']),
    ('alola', ['PKMSVV_PIPELINE099_RUNTIME_PASS region=6', 'PKMSVV_REGION09_CAST_PASS',
               'PKMSVV_REGION09_BOSS_CFG_PASS', 'PKMSVV_REGION09_LIVE_PASS', 'FIN · 45 s']),
    ('cover100', ['PKMSVV_COVER100_PASS loaded=10 w=400 h=240']),
    ('shop100', ['PKMSVV_SHOP100_SHELF_PASS', 'PKMSVV_SHOP100_MINT_PASS', 'PKMSVV_SHOP100_CAPSULE_PASS',
                 'PKMSVV_SHOP100_HIDDEN_USE_PASS', 'PKMSVV_SHOP100_SELL_PASS']),
    ('badge100write', ['PKMSVV_BADGE100_FS rename_over_existing=', 'PKMSVV_BADGE100_WRITE_PASS regions=7']),
    ('badge100read', ['PKMSVV_BADGE100_RELOAD_PASS regions=7']),
]

if __name__ == '__main__':
    qa.main()
