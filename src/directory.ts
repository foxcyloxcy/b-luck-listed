import type {Entry,Category} from './domain.ts'
export const checked='2026-11-29'
export const brands=[
 {name:'KFC',initials:'KFC',color:'#b61e31',source:'https://www.kfc.com.ph/stores',menu:'https://www.kfc.com.ph/',description:'Fried chicken and comfort food'},
 {name:'McDonald’s',initials:'McD',color:'#b57d19',source:'https://www.mcdelivery.com.ph/',menu:'https://www.mcdelivery.com.ph/',description:'Burgers, fries and fast food'},
 {name:'Jollibee',initials:'JB',color:'#c83e24',source:'https://help.jollibee.com.ph/hc/en-ph/articles/12480264281999-Where-can-I-see-a-list-of-Jollibee-stores',menu:'https://help.jollibee.com.ph/hc/en-ph/articles/12480232690319-Where-can-I-see-the-menu',description:'Filipino fast-food favorites'},
 {name:'Wendy’s',initials:'W',color:'#a02b3d',source:'https://wendys.com.ph/tools/locations/directory',menu:'https://wendys.com.ph/',description:'Burgers, chicken and Frosty'}
]
export type DirectoryBranch={brand:string;branch:string;city:string;address:string;source_url:string;category?:Category;id?:string;directory_listing?:boolean}
const w='https://wendys.com.ph/tools/locations/regions/pampanga'
export const branches:DirectoryBranch[]=[
 {brand:'KFC',branch:'Robinsons Angeles',city:'Angeles',address:'Robinsons Place Angeles, MacArthur Highway, Balibago, Pampanga',source_url:brands[0].source},
 {brand:'KFC',branch:'San Fernando',city:'San Fernando',address:'Jose Abad Santos Avenue, Dolores, San Fernando, Pampanga',source_url:brands[0].source},
 {brand:'KFC',branch:'SM San Fernando',city:'San Fernando',address:'Unit 101, Ground floor, V. Tiomico Street, Poblacion, San Fernando, Pampanga',source_url:brands[0].source},
 {brand:'KFC',branch:'Nepomall Angeles',city:'Angeles',address:'Nepomall, Dona Teresa Avenue at St. Joseph, Angeles, Pampanga',source_url:brands[0].source},
 {brand:'KFC',branch:'Telabastagan',city:'San Fernando',address:'Telabastagan, Pampanga',source_url:brands[0].source},
 {brand:'Jollibee',branch:'San Fernando Pampanga',city:'San Fernando',address:'V. Tiomico Street, Santo Rosario, San Fernando, Pampanga',source_url:'https://order.jollibee.com/en/ph/stores/jollibee-san-fernando-pampanga'},
 {brand:'Jollibee',branch:'SM Pampanga',city:'San Fernando',address:'Level 1, SM City Pampanga Main, J. Abad Santos Avenue, San Jose',source_url:'https://order.jollibee.com/en/ph/stores/jollibee-sm-pampanga'},
 {brand:'Jollibee',branch:'SM Pampanga Annex',city:'San Fernando',address:'Level 1, SM City Pampanga Annex, J. Abad Santos Avenue, Dolores',source_url:'https://order.jollibee.com/en/ph/stores/jollibee-sm-pampanga-annex'},
 {brand:'Jollibee',branch:'Angeles',city:'Angeles',address:'J.P. Rizal Street at Miranda Street, San Nicolas, Angeles, Pampanga',source_url:'https://order.jollibee.com/en/ph/stores/jollibee-angeles'},
 {brand:'McDonald’s',branch:'Capital Town',city:'San Fernando',address:'Capital Town, San Fernando, Pampanga',source_url:'https://www.megaworldcorp.com/investors/sites/investors/files/2021-06/MEG%202020%20Annual%20Report.pdf'},
 {brand:'McDonald’s',branch:'Saguin',city:'San Fernando',address:'MacArthur Highway, Saguin, San Fernando, Pampanga',source_url:'https://cityofsanfernando.gov.ph/wp-content/uploads/2026/03/BUSINESS-MASTERLIST-AS-OF-FEBRUARY-27-2026-1.pdf'},
 {brand:'McDonald’s',branch:'Sindalan',city:'San Fernando',address:'MacArthur Highway, Sindalan, San Fernando, Pampanga',source_url:'https://cityofsanfernando.gov.ph/wp-content/uploads/2026/03/BUSINESS-MASTERLIST-AS-OF-FEBRUARY-27-2026-1.pdf'},
 {brand:'Wendy’s',branch:'SM Clark',city:'Angeles',address:'SM City Clark, Angeles, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'Friendship Highway',city:'Angeles',address:'Friendship Highway, Villa Manuela Compound, Angeles, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'San Fernando Pampanga',city:'San Fernando',address:'Jose Abad Santos Road, San Fernando, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'Sindalan',city:'San Fernando',address:'MacArthur Highway, Brgy. Sindalan, San Fernando, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'Phoenix Dau',city:'Mabalacat',address:'Phoenix Dau, McArthur Highway corner Dau Access Road, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'Guagua',city:'Guagua',address:'Olongapo–Gapan Road, San Mattias, Guagua, Pampanga',source_url:w},
 {brand:'Wendy’s',branch:'Mexico Pampanga',city:'Mexico',address:'Shell North Luzon Expressway, Mexico, Pampanga',source_url:w}
]
const base={address:'Fictional example',status:'published' as const,resolved:false,update_note:'',source_url:'',created_at:'2026-11-25T08:00:00Z'}
export const examples:Entry[]=[
 {...base,id:'00000000-0000-4000-8000-000000000001',brand:'The Crooked Spoon',branch:'Sample High Street',city:'Example City',category:'Restaurant',visit_date:'2026-11-25',title:'A long wait for a cold lunch',note:'An illustrative entry showing how a meal can miss expectations. The food temperature and wait time are examples only, not a real visit.',overall:2,scores:{Food:2,Service:2,Cleanliness:4,Value:2},dishes:[{name:'Crispy chicken',rating:2,price:185,note:'Illustrative dish rating'},{name:'Fries',rating:3,price:75,note:'Illustration only'}],wait_minutes:42,spent:260},
 {...base,id:'00000000-0000-4000-8000-000000000002',brand:'Cloud Nine Stay',branch:'Sample Downtown',city:'Example City',category:'Hotel',visit_date:'2026-11-18',title:'A room that did not match the photos',note:'This invented entry demonstrates accommodation-specific ratings and follow-up notes. No real property is being reviewed.',overall:2,scores:{Comfort:2,Service:3,Cleanliness:2,Value:2},dishes:[],wait_minutes:20,spent:1850},
 {...base,id:'00000000-0000-4000-8000-000000000003',brand:'Paper Cup Lab',branch:'Sample Riverside',city:'Example Town',category:'Cafe',visit_date:'2026-11-12',title:'The coffee was not quite right',note:'This is a fictional cafe visit for layout demonstration. The separate scores highlight how one poorly rated order can differ from the service experience.',overall:3,scores:{Food:2,Service:4,Cleanliness:4,Value:2},dishes:[{name:'Iced latte',rating:1,price:160,note:'Sample only'}],wait_minutes:12,spent:160}
]
