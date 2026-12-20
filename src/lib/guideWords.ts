import { translations } from './languages';
export type Language = 'en' | keyof typeof translations;

// Each row follows the locale order below. Keep the keys independent of display order.
const locales: Language[] = ['en', 'de', 'es', 'fr', 'pt', 'he', 'ar', 'zh', 'ja'];
const words = {
  openYears:
    'Select a year range to see annual figures.|Wählen Sie einen Zeitraum für die Jahreswerte.|Selecciona un período para ver los datos anuales.|Sélectionnez une période pour voir les chiffres annuels.|Selecione um período para ver os dados anuais.|בחרו טווח שנים כדי לראות את הנתונים לכל שנה.|اختر فترة لعرض الأرقام السنوية.|选择年份区间查看每年的数据。|期間を選択すると年別の数値が表示されます。',
  industryNote:
    'Value added is output minus the goods and services used in production.|Die Wertschöpfung entspricht dem Produktionswert abzüglich der eingekauften Vorleistungen.|El valor añadido es el valor de la producción menos los bienes y servicios utilizados para producirla.|La valeur ajoutée correspond à la production moins les biens et services utilisés pour produire.|O valor adicionado é o valor da produção menos os bens e serviços usados para produzir.|הערך המוסף הוא שווי התפוקה פחות שווי הסחורות והשירותים ששימשו לייצורה.|القيمة المضافة هي قيمة الإنتاج بعد خصم قيمة السلع والخدمات المستخدمة فيه.|增加值是产出价值减去生产中消耗的商品和服务的价值。|付加価値は、生産額から生産に使った財やサービスの額を引いたものです。',
  spendingNote:
    'Government consumption includes public services such as education and health care.|Zum Staatskonsum gehören öffentliche Leistungen wie Bildung und Gesundheitsversorgung.|El consumo público incluye servicios como la educación y la atención sanitaria.|La consommation publique comprend des services comme l’éducation et les soins de santé.|O consumo do governo inclui serviços públicos como educação e saúde.|הצריכה הממשלתית כוללת שירותים ציבוריים כמו חינוך ובריאות.|يشمل الاستهلاك الحكومي خدمات عامة مثل التعليم والرعاية الصحية.|政府消费包括教育和医疗等公共服务。|政府消費には教育や医療などの公共サービスが含まれます。',
  budgetNote:
    'The balance is revenue minus spending. A negative value means a deficit.|Der Saldo ist die Differenz zwischen Einnahmen und Ausgaben. Ein negativer Wert bedeutet ein Defizit.|El saldo es la diferencia entre ingresos y gastos. Si es negativo, hay déficit.|Le solde correspond aux recettes moins les dépenses. Un solde négatif indique un déficit.|O saldo é a receita menos a despesa. Um saldo negativo indica déficit.|המאזן הוא ההפרש בין ההכנסות להוצאות. מאזן שלילי מעיד על גירעון.|الرصيد هو الإيرادات مطروحًا منها الإنفاق. وتشير القيمة السالبة إلى عجز.|财政收支差额等于收入减去支出，负值表示赤字。|歳入から歳出を引いた収支がマイナスなら赤字です。',
  incomeNote:
    'Domestic production and income from abroad are different sources of income. Exports are already part of production.|Einkommen entsteht im Inland oder fließt aus dem Ausland zu. Exporte sind bereits Teil der Produktion.|Los ingresos proceden de la producción nacional y del exterior. Las exportaciones ya forman parte de la producción.|Les revenus proviennent de la production intérieure et de l’étranger. Les exportations sont déjà comprises dans la production.|A renda vem da produção interna e do exterior. As exportações já fazem parte da produção.|ההכנסות מגיעות מייצור מקומי ומחו״ל. היצוא כבר כלול בייצור המקומי.|يأتي الدخل من الإنتاج المحلي ومن الخارج. والصادرات جزء من الإنتاج المحلي.|收入来自国内生产和境外。出口已计入国内生产。|所得には国内の生産から得るものと海外から受け取るものがあります。輸出は国内生産に含まれます。',
  tradeNote:
    'The trade balance is exports minus imports. A negative value means a deficit.|Der Handelssaldo ergibt sich aus Exporten minus Importen. Ein negativer Wert zeigt ein Defizit.|El saldo comercial es la diferencia entre exportaciones e importaciones. Si es negativo, hay déficit.|Le solde commercial correspond aux exportations moins les importations. Une valeur négative indique un déficit.|O saldo comercial é a diferença entre exportações e importações. Um valor negativo indica déficit.|מאזן הסחר הוא היצוא פחות היבוא. ערך שלילי מעיד על גירעון מסחרי.|الميزان التجاري هو قيمة الصادرات ناقص قيمة الواردات. وتشير القيمة السالبة إلى عجز تجاري.|贸易差额等于出口额减去进口额，负值表示贸易逆差。|輸出額から輸入額を引いた値がマイナスなら貿易赤字です。',
  typeNote:
    'The income bands are estimates using current dollars. The World Bank uses the Atlas method.|Die Einkommensgruppen sind Schätzungen in laufenden Dollar. Die Weltbank verwendet die Atlas-Methode.|Los grupos de ingreso se estiman en dólares corrientes. El Banco Mundial usa el método Atlas.|Les catégories de revenu sont estimées en dollars courants. La Banque mondiale utilise la méthode Atlas.|As faixas de renda são estimadas em dólares correntes. O Banco Mundial usa o método Atlas.|קבוצת ההכנסה מוערכת בדולרים שוטפים. הבנק העולמי משתמש בשיטת אטלס.|نقدّر فئات الدخل بالدولار الجاري. ويستخدم البنك الدولي طريقة أطلس.|收入组别按现价美元估算。世界银行使用图表集法。|所得区分は名目米ドルによる推計です。世界銀行はアトラス方式を使用しています。',
  'high-income': 'High income|Hohes Einkommen|Ingreso alto|Revenu élevé|Renda alta|הכנסה גבוהה|دخل مرتفع|高收入|高所得',
  'upper-middle-income':
    'Upper middle income|Oberes mittleres Einkommen|Ingreso mediano alto|Revenu intermédiaire supérieur|Renda média alta|הכנסה בינונית־גבוהה|دخل متوسط مرتفع|中高收入|高中所得',
  'lower-middle-income':
    'Lower middle income|Unteres mittleres Einkommen|Ingreso mediano bajo|Revenu intermédiaire inférieur|Renda média baixa|הכנסה בינונית־נמוכה|دخل متوسط منخفض|中低收入|低中所得',
  'low-income':
    'Low income|Niedriges Einkommen|Ingreso bajo|Faible revenu|Renda baixa|הכנסה נמוכה|دخل منخفض|低收入|低所得',
  surplus: 'Surplus|Überschuss|Superávit|Excédent|Superávit|עודף|فائض|顺差|黒字',
  deficit: 'Deficit|Defizit|Déficit|Déficit|Déficit|גירעון|عجز|逆差|赤字',

  guides:
    'Economy guides|Wirtschaft im Detail|Guías de economía|Guides économiques|Guias de economia|מדריכי כלכלה|أدلة الاقتصاد|经济指南|経済ガイド',
  facts:
    'Key figures|Kennzahlen|Cifras clave|Chiffres clés|Principais dados|נתונים מרכזיים|أرقام رئيسية|关键数据|主要指標',
  'main-industries':
    'Main industries|Wichtigste Branchen|Principales sectores|Principaux secteurs|Principais setores|ענפי המשק המרכזיים|القطاعات الرئيسية|主要产业|主要産業',
  'government-spending':
    'Government spending|Staatsausgaben|Gasto público|Dépenses publiques|Gastos públicos|הוצאות הממשלה|الإنفاق الحكومي|政府支出|政府支出',
  'government-budget':
    'Government budget|Staatshaushalt|Presupuesto público|Budget public|Orçamento público|תקציב הממשלה|الموازنة العامة|政府预算|政府予算',
  'economy-type':
    'Type of economy|Wirtschaftsstruktur|Tipo de economía|Type d’économie|Tipo de economia|סוג הכלכלה|نوع الاقتصاد|经济类型|経済の特徴',
  'how-it-makes-money':
    'Sources of income|Einnahmequellen|Fuentes de ingresos|Sources de revenus|Fontes de renda|מקורות הכנסה|مصادر الدخل|收入来源|収入源',
  'exports-and-imports':
    'Exports and imports|Exporte und Importe|Exportaciones e importaciones|Exportations et importations|Exportações e importações|יצוא ויבוא|الصادرات والواردات|进出口|輸出と輸入',
  sectors:
    'Value added by sector|Wertschöpfung nach Branche|Valor añadido por sector|Valeur ajoutée par secteur|Valor adicionado por setor|ערך מוסף לפי ענף|القيمة المضافة حسب القطاع|各产业增加值|産業別付加価値',
  jobs: 'Share of employment|Anteil an der Beschäftigung|Porcentaje del empleo|Part de l’emploi|Participação no emprego|שיעור מכלל המועסקים|حصة العمالة|就业占比|就業者の割合',
  productivity:
    'Value added per worker (2015 USD)|Wertschöpfung je Erwerbstätigen (USD von 2015)|Valor añadido por trabajador (USD de 2015)|Valeur ajoutée par travailleur (USD de 2015)|Valor adicionado por trabalhador (USD de 2015)|ערך מוסף לעובד (דולר במחירי 2015)|القيمة المضافة لكل عامل (بدولار 2015)|人均劳动增加值（2015年不变美元）|就業者1人当たりの付加価値（2015年米ドル）',
  srv: 'Services|Dienstleistungen|Servicios|Services|Serviços|שירותים|الخدمات|服务业|サービス業',
  ind: 'Industry including construction|Industrie einschließlich Bau|Industria y construcción|Industrie et construction|Indústria e construção|תעשייה ובנייה|الصناعة والبناء|工业和建筑业|工業・建設業',
  agr: 'Agriculture|Landwirtschaft|Agricultura|Agriculture|Agricultura|חקלאות|الزراعة|农业|農業',
  mfg: 'Of which manufacturing (industry)|Davon verarbeitendes Gewerbe (Industrie)|Manufacturas dentro de la industria|Dont industrie manufacturière|Indústria de transformação (parte da indústria)|מתוך התעשייה והבנייה — ייצור|التصنيع ضمن الصناعة|其中制造业（工业）|うち製造業（工業の内数）',
  share:
    'Share of GDP|Anteil am BIP|Porcentaje del PIB|Part du PIB|Parcela do PIB|אחוז מהתמ״ג|نسبة من الناتج المحلي الإجمالي|占国内生产总值的比重|対GDP比',
  costs:
    'Selected expenses (% of expense)|Ausgewählte Posten (% des Aufwands)|Partidas seleccionadas (% del gasto corriente)|Postes choisis (% des charges)|Itens selecionados (% das despesas correntes)|סעיפים נבחרים כאחוז מההוצאות השוטפות|بنود مختارة من المصروفات (%)|部分费用占总费用的比例|主な費用の構成比',
  health:
    'Public health spending|Öffentliche Gesundheitsausgaben|Gasto público en salud|Dépenses publiques de santé|Gasto público em saúde|הוצאה ציבורית על בריאות|الإنفاق العام على الصحة|公共卫生支出|公的医療支出',
  edu: 'Public education spending|Öffentliche Bildungsausgaben|Gasto público en educación|Dépenses publiques d’éducation|Gasto público em educação|הוצאה ציבורית על חינוך|الإنفاق العام على التعليم|公共教育支出|公的教育支出',
  consumption:
    'Government consumption|Staatskonsum|Consumo público|Consommation publique|Consumo do governo|צריכה ממשלתית|الاستهلاك الحكومي|政府消费|政府最終消費',
  pay: 'Employee compensation|Personalkosten|Remuneración de empleados|Rémunération des salariés|Remuneração dos funcionários|שכר ותנאים לעובדים|تعويضات الموظفين|雇员报酬|雇用者報酬',
  transfers:
    'Subsidies and transfers|Subventionen und Transfers|Subsidios y transferencias|Subventions et transferts|Subsídios e transferências|סובסידיות והעברות|الدعم والتحويلات|补贴和转移支付|補助金・移転支出',
  interest: 'Interest|Zinsen|Intereses|Intérêts|Juros|ריבית|الفوائد|利息|利払い',
  purchases:
    'Goods and services|Waren und Dienstleistungen|Bienes y servicios|Biens et services|Bens e serviços|סחורות ושירותים|السلع والخدمات|商品和服务|財・サービス',
  caution:
    'These measures overlap. Do not add them together.|Die Angaben überschneiden sich und sind nicht addierbar.|Las cifras se solapan. No deben sumarse.|Ces chiffres se recoupent. Ne les additionnez pas.|Os valores se sobrepõem. Não os some.|יש חפיפה בין המדדים ואין לחבר אותם.|تتداخل هذه المؤشرات فلا تجمعها.|各项指标有重叠，请勿相加。|各項目には重複があり、合算できません。',
  revenue: 'Revenue|Einnahmen|Ingresos|Recettes|Receitas|הכנסות|الإيرادات|收入|歳入',
  balance: 'Balance|Saldo|Saldo|Solde|Saldo|מאזן|الرصيد|差额|収支',
  debt: 'Public debt|Staatsschulden|Deuda pública|Dette publique|Dívida pública|חוב ציבורי|الدين العام|公共债务|公的債務',
  taxes:
    'Tax revenue|Steuereinnahmen|Ingresos fiscales|Recettes fiscales|Receita tributária|הכנסות ממסים|الإيرادات الضريبية|税收收入|税収',
  exports: 'Exports|Exporte|Exportaciones|Exportations|Exportações|יצוא|الصادرات|出口|輸出',
  imports: 'Imports|Importe|Importaciones|Importations|Importações|יבוא|الواردات|进口|輸入',
  buyers:
    'Main buyers|Wichtigste Käufer|Principales compradores|Principaux clients|Principais compradores|קונים עיקריים|أهم المشترين|主要买家|主な輸出先',
  suppliers:
    'Main suppliers|Wichtigste Lieferanten|Principales proveedores|Principaux fournisseurs|Principais fornecedores|ספקים עיקריים|أهم الموردين|主要供应方|主な輸入元',
  goods: 'Goods|Waren|Bienes|Biens|Bens|סחורות|السلع|商品|財',
  coverage:
    'Only trade between economies on this site is included.|Nur der Handel zwischen den hier erfassten Volkswirtschaften zählt.|Solo se incluye el comercio entre las economías de este sitio.|Seuls les échanges entre les économies du site sont inclus.|Apenas o comércio entre as economias deste site está incluído.|הנתונים כוללים רק מסחר בין המשקים המופיעים באתר.|تشمل الأرقام التجارة بين الاقتصادات المعروضة هنا فقط.|仅统计本站所列经济体之间的贸易。|当サイトに掲載された経済圏間の取引のみを集計しています。',
  remittances:
    'Remittances received|Erhaltene Rücküberweisungen|Remesas recibidas|Envois de fonds reçus|Remessas recebidas|העברות כספים מחו״ל|الحوالات الواردة|收到的侨汇|海外からの送金受取額',
  primary:
    'Primary income from abroad|Primäreinkommen aus dem Ausland|Rentas primarias del exterior|Revenus primaires de l’étranger|Renda primária do exterior|הכנסה ראשונית מחו״ל|الدخل الأولي من الخارج|来自境外的初次收入|海外からの第一次所得',
  dominant:
    'Largest sector by value added|Größter Sektor nach Wertschöpfung|Mayor sector por valor añadido|Premier secteur en valeur ajoutée|Maior setor por valor adicionado|הענף המוביל לפי ערך מוסף|أكبر قطاع حسب القيمة المضافة|增加值最高的产业|付加価値が最大の産業',
  related:
    'Related guides|Weitere Themen|Guías relacionadas|Guides associés|Guias relacionados|מדריכים קשורים|أدلة ذات صلة|相关指南|関連ガイド',
  source: 'Sources|Quellen|Fuentes|Sources|Fontes|מקורות|المصادر|来源|出典',
  trend:
    'Changes over time|Entwicklung|Evolución|Évolution|Evolução|שינויים לאורך זמן|التغير عبر الزمن|历年变化|年次推移',
};
export function guideWords(lang: Language) {
  const column = locales.indexOf(lang);
  return Object.fromEntries(Object.entries(words).map(([key, row]) => [key, row.split('|')[column]])) as Record<
    keyof typeof words,
    string
  >;
}
