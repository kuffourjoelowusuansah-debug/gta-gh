export type Continent = 'africa' | 'asia' | 'europe' | 'namerica' | 'samerica' | 'oceania';

const LISTS: Record<Exclude<Continent, 'africa'>, string> = {
  asia: 'Afghanistan|Armenia|Azerbaijan|Bahrain|Bangladesh|Bhutan|Brunei|Cambodia|China|Georgia|India|Indonesia|Iran|Iraq|Israel|Japan|Jordan|Kazakhstan|Kuwait|Kyrgyzstan|Laos|Lebanon|Malaysia|Mongolia|Myanmar|Nepal|North Korea|Oman|Pakistan|Philippines|Qatar|Saudi Arabia|Singapore|South Korea|Sri Lanka|Syria|Taiwan|Tajikistan|Thailand|Timor-Leste|Turkey|Turkmenistan|UAE|Uzbekistan|Vietnam|Yemen',
  europe: 'Albania|Austria|Belarus|Belgium|Bosnia and Herzegovina|Bulgaria|Croatia|Cyprus|Czechia|Denmark|Estonia|Finland|France|Germany|Greece|Hungary|Iceland|Ireland|Italy|Latvia|Lithuania|Luxembourg|Malta|Moldova|Montenegro|Netherlands|North Macedonia|Norway|Poland|Portugal|Romania|Russia|Serbia|Slovakia|Slovenia|Spain|Sweden|Switzerland|Ukraine|United Kingdom',
  namerica: 'Bahamas|Belize|Canada|Costa Rica|Cuba|Dominican Republic|El Salvador|Guatemala|Haiti|Honduras|Jamaica|Mexico|Nicaragua|Panama|Puerto Rico|Trinidad and Tobago|United States',
  samerica: 'Argentina|Bolivia|Brazil|Chile|Colombia|Ecuador|French Guiana|Guyana|Paraguay|Peru|Suriname|Uruguay|Venezuela',
  oceania: 'Australia|Fiji|New Caledonia|New Zealand|Papua New Guinea|Samoa|Solomon Islands|Vanuatu',
};
const OF = new Map<string, Continent>();
for (const [k, names] of Object.entries(LISTS)) for (const n of names.split('|')) OF.set(n, k as Continent);

/** Every country not listed above that has a city in the game is in Africa. */
export const continentOf = (country = 'Ghana'): Continent => OF.get(country) ?? 'africa';
