export const BRAZIL_STATES = [
  { uf: 'AC', name: 'Acre' },
  { uf: 'AL', name: 'Alagoas' },
  { uf: 'AP', name: 'Amapá' },
  { uf: 'AM', name: 'Amazonas' },
  { uf: 'BA', name: 'Bahia' },
  { uf: 'CE', name: 'Ceará' },
  { uf: 'DF', name: 'Distrito Federal' },
  { uf: 'ES', name: 'Espírito Santo' },
  { uf: 'GO', name: 'Goiás' },
  { uf: 'MA', name: 'Maranhão' },
  { uf: 'MT', name: 'Mato Grosso' },
  { uf: 'MS', name: 'Mato Grosso do Sul' },
  { uf: 'MG', name: 'Minas Gerais' },
  { uf: 'PA', name: 'Pará' },
  { uf: 'PB', name: 'Paraíba' },
  { uf: 'PR', name: 'Paraná' },
  { uf: 'PE', name: 'Pernambuco' },
  { uf: 'PI', name: 'Piauí' },
  { uf: 'RJ', name: 'Rio de Janeiro' },
  { uf: 'RN', name: 'Rio Grande do Norte' },
  { uf: 'RS', name: 'Rio Grande do Sul' },
  { uf: 'RO', name: 'Rondônia' },
  { uf: 'RR', name: 'Roraima' },
  { uf: 'SC', name: 'Santa Catarina' },
  { uf: 'SP', name: 'São Paulo' },
  { uf: 'SE', name: 'Sergipe' },
  { uf: 'TO', name: 'Tocantins' },
] as const;

/** Offline fallback with the main cities of every state. The UI tries IBGE first. */
export const FALLBACK_CITIES: Record<string, string[]> = {
  AC: ['Rio Branco', 'Cruzeiro do Sul', 'Sena Madureira', 'Tarauacá', 'Feijó'],
  AL: ['Maceió', 'Arapiraca', 'Palmeira dos Índios', 'Rio Largo', 'Penedo'],
  AP: ['Macapá', 'Santana', 'Laranjal do Jari', 'Oiapoque', 'Porto Grande'],
  AM: ['Manaus', 'Parintins', 'Itacoatiara', 'Manacapuru', 'Tefé'],
  BA: ['Salvador', 'Feira de Santana', 'Vitória da Conquista', 'Camaçari', 'Lauro de Freitas', 'Ilhéus', 'Porto Seguro'],
  CE: ['Fortaleza', 'Caucaia', 'Juazeiro do Norte', 'Maracanaú', 'Sobral', 'Crato'],
  DF: ['Brasília', 'Ceilândia', 'Taguatinga', 'Guará', 'Águas Claras', 'Planaltina'],
  ES: ['Vitória', 'Vila Velha', 'Serra', 'Cariacica', 'Cachoeiro de Itapemirim'],
  GO: ['Goiânia', 'Aparecida de Goiânia', 'Anápolis', 'Rio Verde', 'Luziânia'],
  MA: ['São Luís', 'Imperatriz', 'São José de Ribamar', 'Timon', 'Caxias'],
  MT: ['Cuiabá', 'Várzea Grande', 'Rondonópolis', 'Sinop', 'Tangará da Serra'],
  MS: ['Campo Grande', 'Dourados', 'Três Lagoas', 'Corumbá', 'Ponta Porã'],
  MG: ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Juiz de Fora', 'Betim', 'Montes Claros', 'Uberaba'],
  PA: ['Belém', 'Ananindeua', 'Santarém', 'Marabá', 'Castanhal'],
  PB: ['João Pessoa', 'Campina Grande', 'Santa Rita', 'Patos', 'Bayeux'],
  PR: ['Curitiba', 'Londrina', 'Maringá', 'Ponta Grossa', 'Cascavel', 'Foz do Iguaçu'],
  PE: ['Recife', 'Jaboatão dos Guararapes', 'Olinda', 'Caruaru', 'Petrolina'],
  PI: ['Teresina', 'Parnaíba', 'Picos', 'Piripiri', 'Floriano'],
  RJ: ['Rio de Janeiro', 'Niterói', 'Nova Iguaçu', 'Duque de Caxias', 'Campos dos Goytacazes', 'Petrópolis'],
  RN: ['Natal', 'Mossoró', 'Parnamirim', 'São Gonçalo do Amarante', 'Caicó'],
  RS: ['Porto Alegre', 'Caxias do Sul', 'Canoas', 'Pelotas', 'Santa Maria', 'Novo Hamburgo'],
  RO: ['Porto Velho', 'Ji-Paraná', 'Ariquemes', 'Vilhena', 'Cacoal'],
  RR: ['Boa Vista', 'Rorainópolis', 'Caracaraí', 'Alto Alegre', 'Mucajaí'],
  SC: ['Florianópolis', 'Joinville', 'Blumenau', 'São José', 'Chapecó', 'Itajaí'],
  SP: ['São Paulo', 'Campinas', 'Santos', 'Guarulhos', 'Ribeirão Preto', 'Sorocaba', 'São Bernardo do Campo', 'Jundiaí', 'Osasco', 'Santo André'],
  SE: ['Aracaju', 'Nossa Senhora do Socorro', 'Lagarto', 'Itabaiana', 'Estância'],
  TO: ['Palmas', 'Araguaína', 'Gurupi', 'Porto Nacional', 'Paraíso do Tocantins'],
};

export const DENOMINATIONS = [
  'Assembleia de Deus',
  'Batista',
  'Católica',
  'Comunidade',
  'Congregacional',
  'Igreja de Cristo',
  'Luterana',
  'Metodista',
  'Não denominacional',
  'Nova Vida',
  'Pentecostal',
  'Presbiteriana',
  'Renascer',
  'Universal',
  'Outra',
];

export const INSTRUMENTS = [
  'Voz / Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado / Piano',
  'Bateria',
  'Percussão',
  'Violino',
  'Viola',
  'Cello',
  'Saxofone',
  'Trompete',
  'Flauta',
  'Sanfona',
  'Ukulele',
];

export const MUSIC_STYLES = [
  'Adoração',
  'Gospel',
  'Pop',
  'Rock',
  'MPB',
  'Jazz',
  'Soul',
  'Clássico',
  'Contemporâneo',
  'Hinos tradicionais',
  'Black music',
  'Sertanejo',
];

/** Approximate city coordinates, used for the privacy-friendly distance filter. */
export const CITY_COORDS: Record<string, [number, number]> = {
  'São Paulo': [-23.5505, -46.6333],
  Campinas: [-22.9099, -47.0626],
  Santos: [-23.9608, -46.3336],
  Guarulhos: [-23.4538, -46.5333],
  'Ribeirão Preto': [-21.1704, -47.8103],
  Sorocaba: [-23.5015, -47.4526],
  'Rio de Janeiro': [-22.9068, -43.1729],
  Niterói: [-22.8832, -43.1034],
  'Belo Horizonte': [-19.9167, -43.9345],
  Uberlândia: [-18.9186, -48.2772],
  Curitiba: [-25.4284, -49.2733],
  Londrina: [-23.3045, -51.1696],
  Florianópolis: [-27.5954, -48.548],
  Joinville: [-26.3045, -48.8487],
  'Porto Alegre': [-30.0346, -51.2177],
  Salvador: [-12.9777, -38.5016],
  Recife: [-8.0476, -34.877],
  Fortaleza: [-3.7319, -38.5267],
  Brasília: [-15.7939, -47.8828],
  Goiânia: [-16.6869, -49.2648],
  Manaus: [-3.119, -60.0217],
  Belém: [-1.4558, -48.4902],
  Vitória: [-20.3155, -40.3128],
  Natal: [-5.7945, -35.211],
  'João Pessoa': [-7.1195, -34.845],
  Maceió: [-9.6658, -35.7353],
  Aracaju: [-10.9091, -37.0677],
  Teresina: [-5.0892, -42.8019],
  'São Luís': [-2.5307, -44.3068],
  Cuiabá: [-15.6014, -56.0979],
  'Campo Grande': [-20.4697, -54.6201],
  Palmas: [-10.184, -48.3336],
  'Porto Velho': [-8.7608, -63.8999],
  'Rio Branco': [-9.9754, -67.8249],
  Macapá: [0.0349, -51.0694],
  'Boa Vista': [2.8235, -60.6758],
};

export function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const [lat1, lon1] = a;
  const [lat2, lon2] = b;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
