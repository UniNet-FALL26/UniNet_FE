const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,
    {exports,Date,Map,Set,Math,require:key=>{assert.ok(key in imports,key);return imports[key];}});
  return exports;
}
const utils=load('src/utils/git-insights.ts');
const chartUtils=load('src/utils/git-insights-charts.ts');
function fixture(width=1014,open=false) {
  let stateIndex=0;const selections=[];
  const react={useState:initial=>{const index=stateIndex++;return [initial===320?width:index===8?open:typeof initial==='function'?initial():initial,value=>selections.push(value)];}};
  const jsx=(type,props)=>typeof type==='function'?type(props):{type,props};
  const native=Object.fromEntries(['ActivityIndicator','Pressable','ScrollView','Text','TextInput','View'].map(name=>[name,name]));
  native.StyleSheet={create:x=>x};native.Platform={OS:'web'};
  const imports={react,'react/jsx-runtime':{jsx,jsxs:jsx},'react-native':native,
    'react-native-chart-kit/v2':{BarChart:'BarChart',PieChart:'PieChart'},'@/utils/git-insights':utils,'@/utils/git-insights-charts':chartUtils,
    '../hub/ProjectHubUI':{HubIcon:'HubIcon',HubAction:'HubAction',hubColors:{}},
    '@/utils/project-members':{projectDisplayMembers:()=>[]},'@/hooks/useGitInsights':{useGitInsights:()=>({loading:true})}};
  const charts=load('src/components/projects/insights/GitInsightsCharts.tsx',imports);
  const panel=load('src/components/projects/insights/ProjectGitInsightsPanel.tsx',{...imports,'./GitInsightsCharts':charts});
  return {...charts,...panel,selections};
}
function nodes(tree) {return Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'?[tree,...nodes(tree.props?.children)]:[];}
const metric=buckets=>({status:'PARTIAL',total:buckets.reduce((n,b)=>n+b.count,0),buckets,contributors:[],categories:{}});
test('short heatmap renders exactly four real dates with touch/keyboard details and no padded days',()=>{
  const f=fixture();const buckets=Array.from({length:4},(_,i)=>({start:`2026-12-0${i+1}T00:00:00Z`,count:i}));
  const tree=f.GitActivityHeatmap({metric:metric(buckets),compact:true,width:328});
  const days=nodes(tree).filter(n=>n.type==='Pressable');assert.equal(days.length,4);
  assert.match(days[0].props.accessibilityLabel,/2026-12-01: 0 event/);
  days[3].props.onPress();days[2].props.onFocus();assert.match(f.selections[0],/2026-12-04: 3 event/);assert.match(f.selections[1],/2026-12-03: 2 event/);
});
test('long calendar renders only in-range date controls and preserves zero/unknown semantics',()=>{
  const f=fixture();const buckets=Array.from({length:90},(_,i)=>({start:new Date(Date.UTC(2026,8,i+1)).toISOString(),count:i%4}));
  const tree=f.GitActivityHeatmap({metric:metric(buckets),compact:false,width:465});
  const days=nodes(tree).filter(n=>n.type==='Pressable');assert.equal(days.length,90);
  assert.match(days[0].props.accessibilityLabel,/2026-09-01: 0 event/);
  assert.equal(nodes(tree).filter(n=>n.type==='ScrollView').length,1);
});
test('compact timeline retains aggregate counts, bounded horizontal scrolling and tap details',()=>{
  const f=fixture();const tree=f.CommitTimelineChart({metric:metric([{start:'2026-12-01T00:00:00Z',count:7}]),width:328});
  const chart=nodes(tree).find(n=>n.type==='BarChart');assert.equal(chart.props.height,180);assert.equal(chart.props.data[0].count,7);
  chart.props.interaction.onSelect({raw:{date:'2026-12-01'},value:7});assert.match(f.selections[0],/7 commit/);
});
for(const [width,open,label] of [[1014,false,'desktop'],[1014,true,'desktop advanced'],[362,false,'mobile closed'],[362,true,'mobile open']]) {
  test(`${label}: main filter controls are visible once and responsive only within Insights`,()=>{
    const f=fixture(width,open);const tree=f.ProjectGitInsightsPanel({project:{id:'fixture'}});const all=nodes(tree);
    const dates=all.filter(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Ngày bắt đầu UTC');
    assert.equal(dates.length,width>=830||open?1:0);
    assert.equal(all.filter(n=>n.props?.accessibilityLabel==='Chọn repository').length,width>=830?1:0);
    assert.equal(all.filter(n=>n.type==='HubAction'&&n.props.title==='Áp dụng bộ lọc').length,width>=830||open?1:0);
  });
}
