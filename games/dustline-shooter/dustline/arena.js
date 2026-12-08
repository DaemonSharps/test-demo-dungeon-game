// PROTOTYPE - NOT FOR PRODUCTION
// Question: A complete 4 vs 4 arena with pistol and knife.
// Date: 2026-12-08
window.DUST_ARENA = {
  width: 48, depth: 40,
  obstacles: [
    {x:0,z:0,w:5,d:5,h:3.4,kind:'reactor'},
    {x:-10,z:-7,w:6,d:3,h:2.7,kind:'module'},
    {x:10,z:7,w:6,d:3,h:2.7,kind:'module'},
    {x:10,z:-7,w:5,d:3,h:2.1,kind:'cargo'},
    {x:-10,z:7,w:5,d:3,h:2.1,kind:'cargo'},
    {x:-18,z:0,w:3,d:7,h:3.3,kind:'pillar'},
    {x:18,z:0,w:3,d:7,h:3.3,kind:'pillar'},
    {x:-7,z:12,w:5,d:2,h:1.55,kind:'cover'},
    {x:7,z:-12,w:5,d:2,h:1.55,kind:'cover'},
    {x:11,z:15,w:3,d:2,h:1.4,kind:'cover'},
    {x:-11,z:-15,w:3,d:2,h:1.4,kind:'cover'}
  ],
  spawns: [
    [{x:-7,z:17},{x:-2,z:17},{x:3,z:17},{x:8,z:17}],
    [{x:7,z:-17},{x:2,z:-17},{x:-3,z:-17},{x:-8,z:-17}]
  ]
};
