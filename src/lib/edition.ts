import { annual, metrics, seriesURL } from './annual';
import { canvasSchema, datasetSchema } from './schema';
import { resolve } from './load';

const sectors = [
  ['households','Residents and work','users','medium',0,0,['SP.POP.TOTL','SL.UEM.TOTL.ZS','NE.CON.PRVT.ZS','labour','disposable','median','oecd','wealth','housing','property','icp','SI.POV.GINI','NE.CON.PRVT.PC.KD.ZG','earn_ses_pub2s','aic','BM.TRF.PWKR.CD.DT','BX.TRF.PWKR.CD.DT']],
  ['output','Domestic economy','factory','accent',780,0,['NY.GDP.MKTP.CD','NY.GDP.PCAP.CD','NY.GDP.MKTP.KD.ZG','NY.GDP.PCAP.PP.CD','NY.GNP.MKTP.CD','gni','NY.GNP.PCAP.PP.CD','NY.ADJ.NNTY.PC.CD','net','NY.GSR.NFCY.CD','BX.GSR.FCTY.CD','BM.GSR.FCTY.CD']],
  ['rest-of-world','International trade','globe','strong',1630,0,['BX.GSR.GNFS.CD','BM.GSR.GNFS.CD','NE.EXP.GNFS.ZS','NE.IMP.GNFS.ZS']],
  ['government','Government consumption','landmark','accent',0,410,['NE.CON.GOVT.ZS',...metrics.filter(([k])=>k.startsWith('GC.')).map(([k])=>k),'SE.XPD.TOTL.GD.ZS','SH.XPD.GHED.GD.ZS']],
  ['industries','Industries and investment','factory','medium',780,410,['NV.SRV.TOTL.CD','NV.AGR.TOTL.CD','NV.IND.TOTL.CD','NV.IND.MANF.CD','NE.GDI.FTOT.ZS','hours','SL.GDP.PCAP.EM.KD','BX.KLT.DINV.CD.WD','BM.KLT.DINV.CD.WD']],
  ['exports','Composition of goods exports','globe','strong',1630,410,metrics.filter(([k])=>k.startsWith('TX.')).map(([k])=>k)],
  ['banks','Credit, money and prices','vault','soft',0,820,['debt','FB.AST.NPER.ZS','FR.INR.LEND','FR.INR.DPST','FD.AST.PRVT.GD.ZS','FM.LBL.BMNY.GD.ZS','FP.CPI.TOTL.ZG']],
  ['receipts','Service exports','globe','medium',780,820,metrics.filter(([k])=>k.startsWith('BX.GSR.')&&!/FCTY|GNFS/.test(k)).map(([k])=>k)],
  ['payments','Service imports','globe','soft',1630,820,metrics.filter(([k])=>k.startsWith('BM.GSR.')&&!/FCTY|GNFS/.test(k)).map(([k])=>k)],
] as const;
const id=(code:string)=>code.toLowerCase().replaceAll('.','_');
export function edition(slug:string,title:string,year:string){
  const {iso,years}=annual(slug), row=years[year];
  const figures=Object.fromEntries(metrics.filter(([k])=>row[k]!=null).map(([k,m])=>{
    const usd=m.unit==='USD';
    const source=k==='wealth'?'World Inequality Database':k==='icp'?'World Bank ICP':k==='oecd'?'OECD IDD':k==='debt'?'BIS':iso==='TWN'?'IMF WEO, October 2026':m.url.includes('worldbank')?'World Bank WDI':m.url.includes('eurostat')?'Eurostat':'ILOSTAT';
    return [id(k),{label:m.title+' · '+m.unit, value:row[k]!/(usd?1e9:1),
      unit:usd?'USD_bn':m.unit.includes('%')?'percent':m.unit==='people'?'count':m.unit,
      measure:['FI.RES.TOTL.CD','DT.DOD.DECT.CD'].includes(k)?'stock':usd?'flow':'other',period:year,source,url:seriesURL(iso,k,year),
      derived:k==='gni'||k==='oecd',tier:k==='wealth'?'estimate':'official',note:source.startsWith('IMF')?m.title+' · IMF data can include estimates.':m.definition+' · '+m.vintage}];
  }));
  const ds=datasetSchema.parse({year:+year,currency:{code:'USD',name:'USD',symbol:'$'},usdRate:1,figures});
  const nodes=sectors.map(([key,name,icon,tone,x,y,keys])=>{
    const stats=keys.filter(k=>row[k]!=null).map(k=>({label:figures[id(k)].label,value:'{'+id(k)+'}'}));
    return {id:key,title:name,icon,tone,x,y,stats,value:stats[0]?.value,
      summary:stats[0]?.label??'No matching observation for this year.'};
  });
  const edges=[];
  for (const [prefix,side,labels] of [['gnfs','0.26',['Import payments','Export receipts']],['fcty','0.74',['Income paid','Income received']]] as const){
    const value='bm_gsr_'+prefix+'_cd', valueBack='bx_gsr_'+prefix+'_cd';
    if(figures[value]?.value>=0 && figures[valueBack]?.value>=0)
      edges.push({from:'output:right@'+side,to:'rest-of-world:left@'+side,value,valueBack,both:true,
        label:[labels[0]+' {'+value+'}',labels[1]+' {'+valueBack+'}']});
  }
  const canvas=canvasSchema.parse({slug,title:title+' · '+year,caption:'Annual accounts · current US dollars and stated units',
    dataset:slug+'-annual-'+year,nodes,edges,about:{intro:['The international series available for this year. Sector cards list related indicators, including overlapping totals. Arrows show payments between this economy and the rest of the world. Other sector counterparties are unspecified.']},
    tour:{title:'Explore '+year,nodes:['output','households','rest-of-world']}});
  return resolve(canvas,canvas.dataset,ds);
}
