# Alpha09.9 measured performance

Local evidence: Windows Azahar 2127.1, disposable portable profile,
New3DS mode, CPU 100%, OpenGL. Native final 3DSX SHA256:
`91d4953b7784065f5e2940c83e511edd9a968d365331fff5c608973e877a2027`.
This is emulator evidence, not Old/New 3DS hardware performance certification.

| Metric | Five-minute actual native play |
|---|---:|
| Game time | 300 s |
| Average / minimum sampled FPS | 59.9 / 58 |
| Level / defeats | 11 / 577 |
| Passive skill casts | 869 |
| Manual / automatic dash | 1 / 82 |
| Recorded frames | 17,915 |
| Frame median / p95 / p99 | 17 / 17 / 20 ms |
| Worst frame / frames above 50 ms | 209 ms / 2 |
| Linear free start / end | 14,358 / 13,974 KB |
| Heap after initial load / end | 5,620 / 5,785 KB |
| Texture resident start / end | 5,952 / 6,336 KB |
| Sprite loads in match / maximum read | 6 / 17 ms |

The linear decrease matches additional resident textures; the five-minute
sample does not prove absence of a long-run leak. Worst frame includes first
terrain/draw initialization; resource loading still produces visible stalls.
The engine's emulator-reported multi-gigabyte svc free-memory field is not
a valid physical 3DS memory budget and is deliberately excluded above.

No broad renderer/AI rewrites in this slice. The generated region header
adds only small constant metadata, not whole Web assets or a JS runtime.
Next performance work: real 30-minute dense-battle run on both Old/New 3DS,
frame/memory sampling through transitions, deferred/preloaded sprite and
terrain costs, audio and suspend/resume. Optimize measured stalls without
silently removing gameplay or lowering encounter rules.

Other local scenarios passed: touch8qa, fusion8qa, skillqa, speedqa,
kalosgate, save099write and save099read. Save cases boot separately and use
only a nested QA fixture directory; no personal save was used or modified.
