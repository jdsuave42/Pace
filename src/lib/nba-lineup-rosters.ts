import { sampleDeskPlayers } from "./nba-sample-career";

export type LineupPlayer = {
  id: string;
  name: string;
  team: string;
  pos: string;
  start: number;
};

const EXTRA: Record<string, Array<[string, string, string, number]>> = {
  ATL: [["Trae Young", "G", "trae-young", 2018], ["Jalen Johnson", "F", "jalen-johnson", 2021], ["Dyson Daniels", "G", "dyson-daniels", 2022], ["Onyeka Okongwu", "C", "onyeka-okongwu", 2020], ["Zaccharie Risacher", "F", "zaccharie-risacher", 2024], ["Clint Capela", "C", "clint-capela", 2019], ["Bogdan Bogdanovic", "G", "bogdan-bogdanovic", 2019], ["De'Andre Hunter", "F", "deandre-hunter", 2019]],
  BOS: [["Jayson Tatum", "F", "jayson-tatum", 2017], ["Jaylen Brown", "G", "jaylen-brown", 2016], ["Derrick White", "G", "derrick-white", 2019], ["Jrue Holiday", "G", "jrue-holiday", 2019], ["Kristaps Porzingis", "C", "kristaps-porzingis", 2019], ["Al Horford", "C", "al-horford", 2019], ["Payton Pritchard", "G", "payton-pritchard", 2020], ["Sam Hauser", "F", "sam-hauser", 2021]],
  BKN: [["Cam Thomas", "G", "cam-thomas", 2021], ["Nic Claxton", "C", "nic-claxton", 2019], ["Cameron Johnson", "F", "cameron-johnson", 2019], ["Dennis Schroder", "G", "dennis-schroder", 2019], ["Dorian Finney-Smith", "F", "dorian-finney-smith", 2019], ["Day'Ron Sharpe", "C", "dayron-sharpe", 2021], ["Noah Clowney", "F", "noah-clowney", 2023], ["Trendon Watford", "F", "trendon-watford", 2021]],
  CHA: [["LaMelo Ball", "G", "lamelo-ball", 2020], ["Brandon Miller", "F", "brandon-miller", 2023], ["Miles Bridges", "F", "miles-bridges", 2019], ["Mark Williams", "C", "mark-williams", 2022], ["Tre Mann", "G", "tre-mann", 2021], ["Moussa Diabate", "F", "moussa-diabate", 2022], ["Nick Richards", "C", "nick-richards", 2020], ["Grant Williams", "F", "grant-williams", 2019]],
  CHI: [["Coby White", "G", "coby-white", 2019], ["Josh Giddey", "G", "josh-giddey", 2021], ["Nikola Vucevic", "C", "nikola-vucevic", 2019], ["Ayo Dosunmu", "G", "ayo-dosunmu", 2021], ["Patrick Williams", "F", "patrick-williams", 2020], ["Zach Collins", "C", "zach-collins", 2019], ["Matas Buzelis", "F", "matas-buzelis", 2024], ["Jalen Smith", "C", "jalen-smith", 2020]],
  CLE: [["Donovan Mitchell", "G", "donovan-mitchell", 2019], ["Evan Mobley", "C", "evan-mobley", 2021], ["Darius Garland", "G", "darius-garland", 2019], ["Jarrett Allen", "C", "jarrett-allen", 2019], ["Max Strus", "G", "max-strus", 2019], ["Dean Wade", "F", "dean-wade", 2019], ["Caris LeVert", "G", "caris-levert", 2019], ["Sam Merrill", "G", "sam-merrill", 2020]],
  DAL: [["Kyrie Irving", "G", "kyrie-irving", 2019], ["P.J. Washington", "F", "pj-washington", 2019], ["Dereck Lively II", "C", "dereck-lively", 2023], ["Daniel Gafford", "C", "daniel-gafford", 2019], ["Klay Thompson", "G", "klay-thompson", 2019], ["Naji Marshall", "F", "naji-marshall", 2020], ["Spencer Dinwiddie", "G", "spencer-dinwiddie", 2019], ["Max Christie", "G", "max-christie", 2022]],
  DEN: [["Nikola Jokic", "C", "nikola-jokic", 2015], ["Jamal Murray", "G", "jamal-murray", 2016], ["Michael Porter Jr.", "F", "michael-porter", 2018], ["Aaron Gordon", "F", "aaron-gordon", 2019], ["Christian Braun", "G", "christian-braun", 2022], ["Russell Westbrook", "G", "russell-westbrook", 2019], ["Peyton Watson", "F", "peyton-watson", 2022], ["Julian Strawther", "G", "julian-strawther", 2023]],
  DET: [["Cade Cunningham", "G", "cade-cunningham", 2021], ["Jalen Duren", "C", "jalen-duren", 2022], ["Ausar Thompson", "F", "ausar-thompson", 2023], ["Jaden Ivey", "G", "jaden-ivey", 2022], ["Tobias Harris", "F", "tobias-harris", 2019], ["Tim Hardaway Jr.", "G", "tim-hardaway", 2019], ["Isaiah Stewart", "C", "isaiah-stewart", 2020], ["Ron Holland", "F", "ron-holland", 2024]],
  GSW: [["Stephen Curry", "G", "stephen-curry", 2012], ["Draymond Green", "F", "draymond-green", 2013], ["Jonathan Kuminga", "F", "jonathan-kuminga", 2021], ["Brandin Podziemski", "G", "brandin-podziemski", 2023], ["Buddy Hield", "G", "buddy-hield", 2019], ["Trayce Jackson-Davis", "C", "trayce-jackson-davis", 2023], ["Gary Payton II", "G", "gary-payton", 2019], ["Moses Moody", "G", "moses-moody", 2021]],
  HOU: [["Alperen Sengun", "C", "alperen-sengun", 2021], ["Jalen Green", "G", "jalen-green", 2021], ["Fred VanVleet", "G", "fred-vanvleet", 2019], ["Dillon Brooks", "F", "dillon-brooks", 2019], ["Amen Thompson", "G", "amen-thompson", 2023], ["Jabari Smith Jr.", "F", "jabari-smith", 2022], ["Steven Adams", "C", "steven-adams", 2019], ["Tari Eason", "F", "tari-eason", 2022]],
  IND: [["Tyrese Haliburton", "G", "tyrese-haliburton", 2020], ["Pascal Siakam", "F", "pascal-siakam", 2019], ["Myles Turner", "C", "myles-turner", 2019], ["Andrew Nembhard", "G", "andrew-nembhard", 2022], ["Bennedict Mathurin", "G", "bennedict-mathurin", 2022], ["Aaron Nesmith", "F", "aaron-nesmith", 2020], ["Obi Toppin", "F", "obi-toppin", 2020], ["T.J. McConnell", "G", "tj-mcconnell", 2019]],
  LAC: [["James Harden", "G", "james-harden", 2012], ["Ivica Zubac", "C", "ivica-zubac", 2019], ["Norman Powell", "G", "norman-powell", 2019], ["Derrick Jones Jr.", "F", "derrick-jones", 2019], ["Bogdan Bogdanovic", "G", "bogdan-lac", 2019], ["Kris Dunn", "G", "kris-dunn", 2019], ["Nicolas Batum", "F", "nicolas-batum", 2019], ["Amir Coffey", "G", "amir-coffey", 2019]],
  LAL: [["Luka Doncic", "G", "luka-doncic", 2018], ["LeBron James", "F", "lebron-james", 2012], ["Austin Reaves", "G", "austin-reaves", 2021], ["Rui Hachimura", "F", "rui-hachimura", 2019], ["Dorian Finney-Smith", "F", "dorian-lal", 2019], ["Jaxson Hayes", "C", "jaxson-hayes", 2019], ["Gabe Vincent", "G", "gabe-vincent", 2019], ["Dalton Knecht", "G", "dalton-knecht", 2024]],
  MEM: [["Ja Morant", "G", "ja-morant", 2019], ["Jaren Jackson Jr.", "F", "jaren-jackson", 2018], ["Desmond Bane", "G", "desmond-bane", 2020], ["Zach Edey", "C", "zach-edey", 2024], ["Santi Aldama", "F", "santi-aldama", 2021], ["Luke Kennard", "G", "luke-kennard", 2019], ["Jaylen Wells", "G", "jaylen-wells", 2024], ["Brandon Clarke", "F", "brandon-clarke", 2019]],
  MIA: [["Bam Adebayo", "C", "bam-adebayo", 2017], ["Tyler Herro", "G", "tyler-herro", 2019], ["Jimmy Butler", "F", "jimmy-butler", 2013], ["Terry Rozier", "G", "terry-rozier", 2019], ["Nikola Jovic", "F", "nikola-jovic", 2022], ["Jaime Jaquez Jr.", "F", "jaime-jaquez", 2023], ["Duncan Robinson", "G", "duncan-robinson", 2019], ["Kel'el Ware", "C", "kelel-ware", 2024]],
  MIL: [["Giannis Antetokounmpo", "F", "giannis-antetokounmpo", 2013], ["Damian Lillard", "G", "damian-lillard", 2013], ["Brook Lopez", "C", "brook-lopez", 2019], ["Khris Middleton", "F", "khris-middleton", 2019], ["Bobby Portis", "F", "bobby-portis", 2019], ["Gary Trent Jr.", "G", "gary-trent", 2019], ["Kyle Kuzma", "F", "kyle-kuzma", 2019], ["AJ Green", "G", "aj-green", 2022]],
  MIN: [["Anthony Edwards", "G", "anthony-edwards", 2020], ["Julius Randle", "F", "julius-randle", 2019], ["Rudy Gobert", "C", "rudy-gobert", 2019], ["Jaden McDaniels", "F", "jaden-mcdaniels", 2020], ["Mike Conley", "G", "mike-conley", 2019], ["Naz Reid", "C", "naz-reid", 2019], ["Donte DiVincenzo", "G", "donte-divincenzo", 2019], ["Nickeil Alexander-Walker", "G", "nickeil-alexander-walker", 2019]],
  NOP: [["Zion Williamson", "F", "zion-williamson", 2019], ["CJ McCollum", "G", "cj-mccollum", 2019], ["Brandon Ingram", "F", "brandon-ingram", 2019], ["Trey Murphy III", "F", "trey-murphy", 2021], ["Herbert Jones", "F", "herbert-jones", 2021], ["Yves Missi", "C", "yves-missi", 2024], ["Dejounte Murray", "G", "dejounte-murray", 2019], ["Jose Alvarado", "G", "jose-alvarado", 2021]],
  NYK: [["Jalen Brunson", "G", "jalen-brunson", 2018], ["Karl-Anthony Towns", "C", "karl-anthony-towns", 2015], ["OG Anunoby", "F", "og-anunoby", 2019], ["Mikal Bridges", "F", "mikal-bridges", 2018], ["Josh Hart", "G", "josh-hart", 2019], ["Miles McBride", "G", "miles-mcbride", 2021], ["Mitchell Robinson", "C", "mitchell-robinson", 2019], ["Precious Achiuwa", "F", "precious-achiuwa", 2020]],
  OKC: [["Shai Gilgeous-Alexander", "G", "shai-gilgeous-alexander", 2018], ["Chet Holmgren", "C", "chet-holmgren", 2023], ["Jalen Williams", "F", "jalen-williams", 2022], ["Lu Dort", "G", "lu-dort", 2019], ["Isaiah Hartenstein", "C", "isaiah-hartenstein", 2019], ["Alex Caruso", "G", "alex-caruso", 2019], ["Cason Wallace", "G", "cason-wallace", 2023], ["Isaiah Joe", "G", "isaiah-joe", 2020]],
  ORL: [["Paolo Banchero", "F", "paolo-banchero", 2022], ["Franz Wagner", "F", "franz-wagner", 2021], ["Jalen Suggs", "G", "jalen-suggs", 2021], ["Wendell Carter Jr.", "C", "wendell-carter", 2018], ["Kentavious Caldwell-Pope", "G", "kentavious-caldwell-pope", 2019], ["Goga Bitadze", "C", "goga-bitadze", 2019], ["Anthony Black", "G", "anthony-black", 2023], ["Moritz Wagner", "C", "moritz-wagner", 2019]],
  PHI: [["Joel Embiid", "C", "joel-embiid", 2016], ["Tyrese Maxey", "G", "tyrese-maxey", 2020], ["Paul George", "F", "paul-george", 2019], ["Kelly Oubre Jr.", "F", "kelly-oubre", 2019], ["Andre Drummond", "C", "andre-drummond", 2019], ["Quentin Grimes", "G", "quentin-grimes", 2021], ["Kyle Lowry", "G", "kyle-lowry", 2019], ["Guerschon Yabusele", "F", "guerschon-yabusele", 2024]],
  PHX: [["Devin Booker", "G", "devin-booker", 2015], ["Kevin Durant", "F", "kevin-durant", 2012], ["Bradley Beal", "G", "bradley-beal", 2019], ["Jusuf Nurkic", "C", "jusuf-nurkic", 2019], ["Grayson Allen", "G", "grayson-allen", 2019], ["Royce O'Neale", "F", "royce-oneale", 2019], ["Mason Plumlee", "C", "mason-plumlee", 2019], ["Ryan Dunn", "F", "ryan-dunn", 2024]],
  POR: [["Anfernee Simons", "G", "anfernee-simons", 2018], ["Scoot Henderson", "G", "scoot-henderson", 2023], ["Shaedon Sharpe", "G", "shaedon-sharpe", 2022], ["Jerami Grant", "F", "jerami-grant", 2019], ["Deandre Ayton", "C", "deandre-ayton", 2018], ["Toumani Camara", "F", "toumani-camara", 2023], ["Donovan Clingan", "C", "donovan-clingan", 2024], ["Deni Avdija", "F", "deni-avdija", 2020]],
  SAC: [["De'Aaron Fox", "G", "deaaron-fox", 2017], ["Domantas Sabonis", "C", "domantas-sabonis", 2016], ["DeMar DeRozan", "F", "demar-derozan", 2019], ["Keegan Murray", "F", "keegan-murray", 2022], ["Malik Monk", "G", "malik-monk", 2019], ["Keon Ellis", "G", "keon-ellis", 2022], ["Trey Lyles", "F", "trey-lyles", 2019], ["Jonas Valanciunas", "C", "jonas-valanciunas", 2019]],
  SAS: [["Victor Wembanyama", "C", "victor-wembanyama", 2023], ["Stephon Castle", "G", "stephon-castle", 2024], ["Devin Vassell", "G", "devin-vassell", 2020], ["Harrison Barnes", "F", "harrison-barnes", 2019], ["Chris Paul", "G", "chris-paul", 2012], ["Jeremy Sochan", "F", "jeremy-sochan", 2022], ["Keldon Johnson", "F", "keldon-johnson", 2019], ["Julian Champagnie", "F", "julian-champagnie", 2021]],
  TOR: [["Scottie Barnes", "F", "scottie-barnes", 2021], ["RJ Barrett", "G", "rj-barrett", 2019], ["Immanuel Quickley", "G", "immanuel-quickley", 2020], ["Jakob Poeltl", "C", "jakob-poeltl", 2019], ["Gradey Dick", "G", "gradey-dick", 2023], ["Ochai Agbaji", "G", "ochai-agbaji", 2022], ["Chris Boucher", "F", "chris-boucher", 2019], ["Ja'Kobe Walter", "G", "jakobe-walter", 2024]],
  UTA: [["Lauri Markkanen", "F", "lauri-markkanen", 2017], ["Walker Kessler", "C", "walker-kessler", 2022], ["Collin Sexton", "G", "collin-sexton", 2018], ["Jordan Clarkson", "G", "jordan-clarkson", 2019], ["John Collins", "F", "john-collins", 2019], ["Keyonte George", "G", "keyonte-george", 2023], ["Taylor Hendricks", "F", "taylor-hendricks", 2023], ["Kyle Filipowski", "C", "kyle-filipowski", 2024]],
  WAS: [["Jordan Poole", "G", "jordan-poole", 2019], ["Alex Sarr", "C", "alex-sarr", 2024], ["Kyle Kuzma", "F", "kyle-kuzma-was", 2019], ["Bilal Coulibaly", "F", "bilal-coulibaly", 2023], ["Malcolm Brogdon", "G", "malcolm-brogdon", 2019], ["Jonas Valanciunas", "C", "jonas-was", 2019], ["Corey Kispert", "F", "corey-kispert", 2021], ["Bub Carrington", "G", "bub-carrington", 2024]],
};

const VETERAN_FILL: Record<string, Array<[string, string, string]>> = {
  ATL: [["Trae Young", "G", "fill-young"], ["John Collins", "F", "fill-collins"], ["De'Andre Hunter", "F", "fill-hunter"], ["Clint Capela", "C", "fill-capela"], ["Kevin Huerter", "G", "fill-huerter"]],
  BKN: [["Spencer Dinwiddie", "G", "fill-dinwiddie"], ["Joe Harris", "G", "fill-harris"], ["Caris LeVert", "G", "fill-levert"], ["Jarrett Allen", "C", "fill-allen"], ["Taurean Prince", "F", "fill-prince"]],
  CHA: [["Terry Rozier", "G", "fill-rozier"], ["Miles Bridges", "F", "fill-bridges"], ["P.J. Washington", "F", "fill-washington"], ["Cody Martin", "G", "fill-martin"], ["Bismack Biyombo", "C", "fill-biyombo"]],
  CHI: [["Zach LaVine", "G", "fill-lavine"], ["Lauri Markkanen", "F", "fill-markkanen"], ["Coby White", "G", "fill-white"], ["Wendell Carter Jr.", "C", "fill-carter"], ["Tomas Satoransky", "G", "fill-sato"]],
  DET: [["Blake Griffin", "F", "fill-griffin"], ["Derrick Rose", "G", "fill-rose"], ["Luke Kennard", "G", "fill-kennard"], ["Christian Wood", "C", "fill-wood"], ["Bruce Brown", "G", "fill-brown"]],
  GSW: [["Stephen Curry", "G", "fill-curry"], ["Draymond Green", "F", "fill-green"], ["Andrew Wiggins", "F", "fill-wiggins"], ["Kevon Looney", "C", "fill-looney"], ["Jordan Poole", "G", "fill-poole"]],
  HOU: [["James Harden", "G", "fill-harden"], ["Russell Westbrook", "G", "fill-westbrook"], ["P.J. Tucker", "F", "fill-tucker"], ["Eric Gordon", "G", "fill-gordon"], ["Clint Capela", "C", "fill-capela"]],
  IND: [["Domantas Sabonis", "C", "fill-sabonis"], ["Malcolm Brogdon", "G", "fill-brogdon"], ["T.J. Warren", "F", "fill-warren"], ["Myles Turner", "C", "fill-turner"], ["Jeremy Lamb", "G", "fill-lamb"]],
  MEM: [["Ja Morant", "G", "fill-morant"], ["Jaren Jackson Jr.", "F", "fill-jackson"], ["Jonas Valanciunas", "C", "fill-jonas"], ["Dillon Brooks", "F", "fill-brooks"], ["De'Anthony Melton", "G", "fill-melton"]],
  NOP: [["Brandon Ingram", "F", "fill-ingram"], ["Jrue Holiday", "G", "fill-holiday"], ["Zion Williamson", "F", "fill-zion"], ["Lonzo Ball", "G", "fill-ball"], ["Derrick Favors", "C", "fill-favors"]],
  OKC: [["Chris Paul", "G", "fill-paul"], ["Shai Gilgeous-Alexander", "G", "fill-shai"], ["Danilo Gallinari", "F", "fill-gallo"], ["Steven Adams", "C", "fill-adams"], ["Dennis Schroder", "G", "fill-schroder"]],
  ORL: [["Nikola Vucevic", "C", "fill-vucevic"], ["Evan Fournier", "G", "fill-fournier"], ["Aaron Gordon", "F", "fill-gordon"], ["Terrence Ross", "G", "fill-ross"], ["Markelle Fultz", "G", "fill-fultz"]],
  POR: [["Damian Lillard", "G", "fill-lillard"], ["CJ McCollum", "G", "fill-mccollum"], ["Carmelo Anthony", "F", "fill-melo"], ["Hassan Whiteside", "C", "fill-whiteside"], ["Anfernee Simons", "G", "fill-simons"]],
  SAS: [["DeMar DeRozan", "F", "fill-derozan"], ["LaMarcus Aldridge", "C", "fill-aldridge"], ["Dejounte Murray", "G", "fill-murray"], ["Patty Mills", "G", "fill-mills"], ["Jakob Poeltl", "C", "fill-poeltl"]],
  TOR: [["Kyle Lowry", "G", "fill-lowry"], ["Pascal Siakam", "F", "fill-siakam"], ["Fred VanVleet", "G", "fill-fred"], ["Marc Gasol", "C", "fill-gasol"], ["OG Anunoby", "F", "fill-og"]],
  UTA: [["Donovan Mitchell", "G", "fill-mitchell"], ["Rudy Gobert", "C", "fill-gobert"], ["Mike Conley", "G", "fill-conley"], ["Bojan Bogdanovic", "F", "fill-bojan"], ["Royce O'Neale", "F", "fill-oneale"]],
  WAS: [["Bradley Beal", "G", "fill-beal"], ["Davis Bertans", "F", "fill-bertans"], ["Thomas Bryant", "C", "fill-bryant"], ["Ish Smith", "G", "fill-smith"], [" Rui Hachimura", "F", "fill-rui"]],
};

function slugId(team: string, slug: string): string {
  return `lu-${team.toLowerCase()}-${slug}`;
}

export function lineupRoster(team: string, seasons: number[]): LineupPlayer[] {
  const desk = sampleDeskPlayers().filter((player) => player.team === team);
  const extras = EXTRA[team] ?? [];
  const seen = new Set<string>();
  const players: LineupPlayer[] = [];
  for (const player of desk) {
    const start = extras.find((row) => row[0] === player.name)?.[3] ?? 2019;
    if (!seasons.some((season) => season >= start)) continue;
    seen.add(player.name);
    players.push({ id: player.id, name: player.name, team, pos: player.pos, start });
  }
  for (const [name, pos, slug, start] of extras) {
    if (seen.has(name)) continue;
    if (!seasons.some((season) => season >= start)) continue;
    seen.add(name);
    players.push({ id: slugId(team, slug), name, team, pos, start });
  }
  for (const [name, pos, slug] of VETERAN_FILL[team] ?? []) {
    if (players.length >= 8) break;
    if (seen.has(name.trim())) continue;
    seen.add(name.trim());
    players.push({ id: slugId(team, slug), name: name.trim(), team, pos, start: 2019 });
  }
  return players;
}

export function lineupPlayerStart(team: string, id: string): number {
  return lineupRoster(team, [2025]).find((player) => player.id === id)?.start ?? 2019;
}
