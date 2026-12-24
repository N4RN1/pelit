MS=/home/claude/node/node_modules/.bin/mapshaper
$MS k.json -snap interval=5 -dissolve id -clean gap-fill-area=1000000 -filter-islands min-area=700000 -simplify weighted keep-shapes interval=220 -filter-islands min-area=700000 -clean -rename-layers k -o k.topo.json format=topojson quantization=60000 width=0 2>&1 | tail -4
$MS l.json -simplify weighted interval=420 keep-shapes -filter-islands min-area=2000000 -filter-slivers -o l2.json format=geojson precision=10 2>&1 | tail -1
