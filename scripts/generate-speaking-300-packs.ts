import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../src/lib/prisma";

type Seed = {
  id: string;
  level: string;
  part1Topic: string;
  part2CueCard: string;
  part3Focus: string;
};

type GeneratedQuestion = {
  id: string;
  part: string;
  prompt: string;
  preparationTime: number;
  speakingTime: number;
  sortOrder: number;
};

type GeneratedPack = {
  id: string;
  code: string;
  title: string;
  difficulty: string;
  topic: string;
  subtopic: string;
  part1Topics: string[];
  part1Questions: string[];
  part2CueCard: {
    prompt: string;
    bullets: string[];
    preparationSeconds: number;
    speakingSeconds: number;
    followUps: string[];
  };
  part3Questions: string[];
  metadata: Record<string, unknown>;
  questions: GeneratedQuestion[];
  qaBlockers: string[];
};

const DISCLAIMER = "IELTS-style academic practice material. Not an official IELTS test.";
const CREATED_BY = "codex-speaking-300-generator";
const SOURCE_TYPE = "seed_generated_original";

const SEED_SOURCE = `
001 | Easy | Home | Describe your favourite room at home | How homes affect people's daily routines
002 | Easy | Hometown | Describe an interesting place in your hometown | Why people feel attached to hometowns
003 | Easy | Study | Describe a subject you enjoyed at school | The role of school subjects in future careers
004 | Easy | Work | Describe a job you would like to try | How people choose suitable jobs
005 | Easy | Friends | Describe a close friend | The importance of friendship in modern life
006 | Easy | Family | Describe a family member you admire | How families support young people
007 | Easy | Food | Describe a meal you enjoyed | Why food is important in culture
008 | Easy | Cooking | Describe a dish you can cook | Whether young people should learn cooking
009 | Easy | Daily routine | Describe a typical day you enjoy | Why routines help or limit people
010 | Easy | Weekends | Describe a weekend you remember | How people use leisure time
011 | Easy | Weather | Describe weather you like | How weather affects mood and lifestyle
012 | Easy | Clothes | Describe clothes you like wearing | How clothing reflects personality
013 | Easy | Shopping | Describe something you bought recently | Why people buy things they do not need
014 | Easy | Sports | Describe a sport you enjoy watching or playing | The role of sport in community life
015 | Easy | Music | Describe a song you like | How music influences emotions
016 | Easy | Movies | Describe a film you enjoyed | Why films are popular worldwide
017 | Easy | Books | Describe a book you remember | Whether reading is still important
018 | Easy | Animals | Describe an animal you like | How people should treat animals
019 | Easy | Pets | Describe a pet you know | The benefits and responsibilities of keeping pets
020 | Easy | Transport | Describe a form of transport you often use | How transport shapes city life
021 | Easy | Walking | Describe a walk you enjoyed | Why walking is good for health
022 | Easy | Parks | Describe a park you like visiting | Why green spaces matter in cities
023 | Easy | Holidays | Describe a holiday you enjoyed | How travel changes people's views
024 | Easy | Travel | Describe a place you would like to visit | Why people travel to new places
025 | Easy | Technology | Describe a device you often use | How technology changes communication
026 | Easy | Phone | Describe an app you use often | The effects of smartphones on daily life
027 | Easy | Internet | Describe a website you find useful | How the internet affects learning
028 | Easy | Photos | Describe a photo you like | Why people take and keep photographs
029 | Easy | Gifts | Describe a gift you received | The meaning of gifts in relationships
030 | Easy | Birthdays | Describe a birthday celebration | Why people celebrate important days
031 | Easy | Festivals | Describe a festival in your country | Why festivals preserve culture
032 | Easy | Neighbours | Describe a neighbour you know | The value of local communities
033 | Easy | Teachers | Describe a teacher who helped you | What makes a good teacher
034 | Easy | Childhood | Describe a childhood memory | How childhood experiences shape adults
035 | Easy | Games | Describe a game you played as a child | Why games are important for children
036 | Easy | Colours | Describe a colour you like | How colours influence design and mood
037 | Easy | Sleep | Describe a time you slept well | Why sleep is important for productivity
038 | Easy | Health | Describe a healthy habit you have | How people can improve public health
039 | Easy | Exercise | Describe an exercise you enjoy | Why some people avoid exercise
040 | Easy | Restaurants | Describe a restaurant you like | What makes restaurants successful
041 | Easy | Cafes | Describe a cafe you enjoyed visiting | Why cafes are popular meeting places
042 | Easy | Languages | Describe a language you want to learn | Why learning languages matters
043 | Easy | Names | Describe the meaning of your name | How names influence identity
044 | Easy | Handwriting | Describe when you write by hand | Whether handwriting is still useful
045 | Easy | Emails | Describe an important email you sent or received | How written communication has changed
046 | Easy | Time management | Describe a time you were punctual | Why punctuality matters
047 | Easy | Helping others | Describe a time you helped someone | Why people should help others
048 | Easy | Public places | Describe a public place you like | How public spaces affect social life
049 | Easy | Noise | Describe a noisy place you visited | How noise affects people's wellbeing
050 | Easy | Relaxation | Describe something you do to relax | Why relaxation is important today
051 | Easy-Intermediate | Museums | Describe a museum you visited | The role of museums in education
052 | Easy-Intermediate | Art | Describe a piece of art you like | Whether art should be funded publicly
053 | Easy-Intermediate | Libraries | Describe a library you know | How libraries should change in the digital age
054 | Easy-Intermediate | Public transport | Describe a public transport experience | How cities can improve public transport
055 | Easy-Intermediate | Cycling | Describe a cycling experience | Whether cycling should be encouraged
056 | Easy-Intermediate | Cars | Describe a car journey | The future of private car ownership
057 | Easy-Intermediate | Maps | Describe a time you used a map | Whether digital maps reduce people's sense of direction
058 | Easy-Intermediate | Directions | Describe a time you got lost | How people solve problems in unfamiliar places
059 | Easy-Intermediate | Accommodation | Describe a place you stayed away from home | What makes accommodation comfortable
060 | Easy-Intermediate | Hotels | Describe a hotel you stayed in | How tourism changes local communities
061 | Easy-Intermediate | Beaches | Describe a beach you like | How coastal tourism should be managed
062 | Easy-Intermediate | Mountains | Describe a mountain or natural place | Why people enjoy nature
063 | Easy-Intermediate | Rivers | Describe a river or lake you know | How water resources should be protected
064 | Easy-Intermediate | Gardens | Describe a garden you visited | Why gardening is beneficial
065 | Easy-Intermediate | Farming | Describe a farm or countryside place | The importance of agriculture
066 | Easy-Intermediate | Markets | Describe a market you visited | How markets differ from supermarkets
067 | Easy-Intermediate | Online shopping | Describe something you bought online | The risks and benefits of online shopping
068 | Easy-Intermediate | Advertising | Describe an advertisement you remember | How advertising influences consumers
069 | Easy-Intermediate | Brands | Describe a brand you like | Why people trust certain brands
070 | Easy-Intermediate | Money | Describe something you saved money for | How young people should learn financial skills
071 | Easy-Intermediate | Banks | Describe a time you used banking services | How digital banking affects society
072 | Easy-Intermediate | Plans | Describe a plan you made | Why planning is useful
073 | Easy-Intermediate | Goals | Describe a goal you achieved | What helps people stay motivated
074 | Easy-Intermediate | Skills | Describe a skill you learned | Why lifelong learning is important
075 | Easy-Intermediate | Mistakes | Describe a mistake you learned from | How people should respond to failure
076 | Easy-Intermediate | Advice | Describe useful advice you received | Why advice from older people matters
077 | Easy-Intermediate | Decisions | Describe an important decision you made | How people make difficult decisions
078 | Easy-Intermediate | Teamwork | Describe a time you worked in a team | What makes teamwork successful
079 | Easy-Intermediate | Competitions | Describe a competition you joined or watched | Whether competition is good for children
080 | Easy-Intermediate | Prizes | Describe a prize you received | How rewards influence motivation
081 | Easy-Intermediate | Parties | Describe a party you attended | Why celebrations are important socially
082 | Easy-Intermediate | Weddings | Describe a wedding you attended | How marriage customs are changing
083 | Easy-Intermediate | Culture | Describe a cultural tradition | Why traditions should be preserved
084 | Easy-Intermediate | History | Describe a historical place | How people can learn from history
085 | Easy-Intermediate | News | Describe a news story you followed | How news affects public opinion
086 | Easy-Intermediate | Newspapers | Describe a newspaper or magazine you read | Whether print media will survive
087 | Easy-Intermediate | Social media | Describe a social media platform you use | How social media affects relationships
088 | Easy-Intermediate | Celebrities | Describe a famous person you admire | Why society pays attention to celebrities
089 | Easy-Intermediate | Role models | Describe a person who influenced you | The value of role models for young people
090 | Easy-Intermediate | Volunteers | Describe a volunteering experience | Why volunteering benefits society
091 | Easy-Intermediate | Charity | Describe a charity activity you know | Whether governments or individuals should help more
092 | Easy-Intermediate | Environment | Describe something you do to protect the environment | How individuals can reduce environmental damage
093 | Easy-Intermediate | Recycling | Describe a time you recycled something | Why recycling is difficult in some places
094 | Easy-Intermediate | Energy | Describe a time you saved energy | How countries should manage energy use
095 | Easy-Intermediate | Water | Describe a time you saved water | Why water shortages happen
096 | Easy-Intermediate | Animals in zoos | Describe a zoo or animal park | Whether zoos are good or bad
097 | Easy-Intermediate | Education | Describe a useful lesson | How education systems should change
098 | Easy-Intermediate | Exams | Describe an exam you took | Whether exams are the best way to assess students
099 | Easy-Intermediate | Homework | Describe homework you found useful | The role of homework in learning
100 | Easy-Intermediate | Online learning | Describe an online course | Whether online learning can replace classrooms
101 | Intermediate | University | Describe a university course you are interested in | How higher education affects social mobility
102 | Intermediate | Career change | Describe a career you might choose in the future | Why people change careers
103 | Intermediate | Workplace | Describe a workplace you know | How workplaces can improve employee wellbeing
104 | Intermediate | Leadership | Describe a leader you admire | What qualities modern leaders need
105 | Intermediate | Public speaking | Describe a time you spoke in public | Why public speaking is useful
106 | Intermediate | Presentations | Describe a presentation you gave | How communication skills affect careers
107 | Intermediate | Innovation | Describe a useful invention | How innovation changes society
108 | Intermediate | Artificial intelligence | Describe an AI tool you have used | How AI may affect education and work
109 | Intermediate | Robots | Describe a robot or automated machine | Whether robots will replace human workers
110 | Intermediate | Science | Describe a scientific discovery you know | Why science education matters
111 | Intermediate | Medicine | Describe a time you visited a clinic or hospital | How healthcare systems should be improved
112 | Intermediate | Mental health | Describe something that reduces stress | Why mental health awareness is increasing
113 | Intermediate | Diet | Describe a healthy food choice | How governments can encourage healthy eating
114 | Intermediate | Fast food | Describe a fast-food meal | The social effects of fast-food culture
115 | Intermediate | Obesity | Describe a health problem in modern life | Who should be responsible for public health
116 | Intermediate | Ageing | Describe an elderly person you respect | How societies should care for older people
117 | Intermediate | Youth | Describe a young person with ambition | How young people contribute to society
118 | Intermediate | Parenting | Describe something parents teach children | How parenting has changed
119 | Intermediate | Discipline | Describe a rule you followed as a child | Whether children need strict rules
120 | Intermediate | Schools | Describe a school you attended | What makes a school effective
121 | Intermediate | Teachers' roles | Describe a teacher with a special method | How teachers should adapt to technology
122 | Intermediate | Classrooms | Describe a classroom you remember | How classroom design affects learning
123 | Intermediate | Group learning | Describe a group study experience | Whether students learn better alone or together
124 | Intermediate | Creativity | Describe something creative you made | How schools can encourage creativity
125 | Intermediate | Art education | Describe an art class or activity | Whether art is as important as science
126 | Intermediate | Music education | Describe a musical activity | Whether children should learn music
127 | Intermediate | Sports education | Describe a sports lesson | How sport builds character
128 | Intermediate | Discipline in sport | Describe a sports team | Whether professional sport sets a good example
129 | Intermediate | National identity | Describe something that represents your country | How national identity is formed
130 | Intermediate | Migration | Describe a person who moved to another place | How migration affects cities
131 | Intermediate | Multiculturalism | Describe a multicultural event | The benefits and challenges of multicultural societies
132 | Intermediate | Tourism | Describe a tourist attraction | How tourism affects local culture
133 | Intermediate | Over-tourism | Describe a crowded tourist place | How destinations should manage visitor numbers
134 | Intermediate | Local businesses | Describe a small business you know | Why small businesses matter
135 | Intermediate | Entrepreneurs | Describe a businessperson you admire | What makes entrepreneurship difficult
136 | Intermediate | Consumerism | Describe something popular people buy | Whether consumer culture is harmful
137 | Intermediate | Fashion industry | Describe a fashion trend | How fashion affects identity and waste
138 | Intermediate | Housing | Describe a type of home you like | How housing costs affect young people
139 | Intermediate | Urban life | Describe a busy city area | The advantages and disadvantages of city life
140 | Intermediate | Rural life | Describe a rural place | Why some people move to the countryside
141 | Intermediate | Public safety | Describe a safe place | How cities can become safer
142 | Intermediate | Crime | Describe a crime-related news story | Why crime prevention is complex
143 | Intermediate | Laws | Describe a law you think is useful | How laws shape behaviour
144 | Intermediate | Rules at work | Describe a workplace rule | Whether rules limit creativity
145 | Intermediate | Privacy | Describe a time you protected your privacy | Why digital privacy matters
146 | Intermediate | Online safety | Describe a time you were careful online | How people can protect themselves online
147 | Intermediate | Cybersecurity | Describe a security problem you heard about | Who should protect personal data
148 | Intermediate | Digital habits | Describe a digital habit you want to change | How technology affects attention
149 | Intermediate | Screen time | Describe a time you used screens too much | Whether screen time should be limited
150 | Intermediate | Remote work | Describe a time you worked or studied from home | How remote work changes society
151 | Upper-Intermediate | Work-life balance | Describe a period when you were very busy | How societies can reduce work stress
152 | Upper-Intermediate | Productivity | Describe a method that helps you work efficiently | Whether productivity culture is healthy
153 | Upper-Intermediate | Motivation | Describe a time you stayed motivated | What drives long-term achievement
154 | Upper-Intermediate | Failure | Describe a time you failed at something | How failure should be viewed in education
155 | Upper-Intermediate | Risk-taking | Describe a risk you took | Why some people avoid risks
156 | Upper-Intermediate | Change | Describe a major change in your life | Why people resist change
157 | Upper-Intermediate | Adaptability | Describe a time you adapted to a new situation | Why adaptability is important today
158 | Upper-Intermediate | Globalisation | Describe something global you use | How globalisation affects local cultures
159 | Upper-Intermediate | International trade | Describe a product from another country | How trade influences daily life
160 | Upper-Intermediate | Economic inequality | Describe a place where life seems expensive | Why inequality is difficult to solve
161 | Upper-Intermediate | Poverty | Describe a charity or social project | How societies should reduce poverty
162 | Upper-Intermediate | Public services | Describe a public service you use | How governments should prioritise spending
163 | Upper-Intermediate | Taxation | Describe a public facility | Whether people should pay higher taxes for better services
164 | Upper-Intermediate | Infrastructure | Describe a road, bridge or station | How infrastructure affects economic development
165 | Upper-Intermediate | Traffic congestion | Describe a traffic problem | How cities can reduce congestion
166 | Upper-Intermediate | Urban planning | Describe a well-designed area | What makes a city liveable
167 | Upper-Intermediate | Smart cities | Describe a technology used in cities | Whether smart cities improve quality of life
168 | Upper-Intermediate | Sustainability | Describe an eco-friendly product | How sustainable living can become mainstream
169 | Upper-Intermediate | Climate change | Describe extreme weather you experienced | How individuals and governments should respond
170 | Upper-Intermediate | Renewable energy | Describe a renewable energy source | Whether renewable energy can replace fossil fuels
171 | Upper-Intermediate | Waste management | Describe a waste problem | How societies can reduce waste
172 | Upper-Intermediate | Plastic pollution | Describe a plastic item you often use | How plastic pollution should be controlled
173 | Upper-Intermediate | Biodiversity | Describe a wild animal or plant | Why biodiversity matters
174 | Upper-Intermediate | Conservation | Describe a protected natural area | Whether conservation conflicts with economic growth
175 | Upper-Intermediate | Public health campaigns | Describe a health campaign | How campaigns influence behaviour
176 | Upper-Intermediate | Vaccination | Describe a public health decision | How trust affects public health policy
177 | Upper-Intermediate | Medical technology | Describe a medical technology | How technology changes healthcare access
178 | Upper-Intermediate | Ageing population | Describe an older person's lifestyle | How ageing populations affect economies
179 | Upper-Intermediate | Childcare | Describe a childcare experience | Whether childcare should be publicly funded
180 | Upper-Intermediate | Gender roles | Describe a role model of any gender | How gender roles are changing
181 | Upper-Intermediate | Equality | Describe a fair or unfair situation | How societies can promote equality
182 | Upper-Intermediate | Education access | Describe an educational opportunity | Whether education should be free
183 | Upper-Intermediate | Standardised testing | Describe a difficult test | How exams affect learning quality
184 | Upper-Intermediate | University costs | Describe a university you know | Whether higher education is worth the cost
185 | Upper-Intermediate | Vocational training | Describe a practical skill course | Why vocational training is undervalued
186 | Upper-Intermediate | Research | Describe a topic you researched | Why research skills matter
187 | Upper-Intermediate | Libraries and data | Describe a place for research | How access to information affects society
188 | Upper-Intermediate | Media bias | Describe a news source you trust | How people can recognise biased information
189 | Upper-Intermediate | Misinformation | Describe a false story you heard | How misinformation spreads
190 | Upper-Intermediate | Freedom of speech | Describe a debate you watched | Where limits on speech should be drawn
191 | Upper-Intermediate | Social responsibility | Describe a responsible action | Whether individuals or institutions should lead change
192 | Upper-Intermediate | Corporate ethics | Describe a company you know | How businesses should balance profit and ethics
193 | Upper-Intermediate | Workplace automation | Describe a job affected by technology | How automation changes employment
194 | Upper-Intermediate | Digital education | Describe a digital learning experience | Whether technology improves educational equality
195 | Upper-Intermediate | Data privacy | Describe an app that collects data | How personal data should be regulated
196 | Upper-Intermediate | Surveillance | Describe a security camera or monitoring system | The balance between safety and privacy
197 | Upper-Intermediate | Online identity | Describe how people present themselves online | How online identity differs from real identity
198 | Upper-Intermediate | Influencers | Describe an online personality | How influencers affect young people
199 | Upper-Intermediate | Cultural change | Describe a tradition that is changing | Why cultures evolve over time
200 | Upper-Intermediate | Generational differences | Describe a difference between generations | How generations can understand each other
201 | Advanced | Social mobility | Describe someone who improved their life through education | Whether education can overcome inequality
202 | Advanced | Meritocracy | Describe a competitive environment | Whether success depends more on talent or opportunity
203 | Advanced | Public trust | Describe an institution people trust | How trust in institutions is built or lost
204 | Advanced | Democracy | Describe a civic activity | Why citizen participation matters
205 | Advanced | Public policy | Describe a government decision | How governments should make difficult trade-offs
206 | Advanced | Welfare systems | Describe support given to people in need | Whether welfare creates dependency or fairness
207 | Advanced | Healthcare ethics | Describe a difficult health decision | How medical resources should be allocated
208 | Advanced | Genetic technology | Describe a scientific development | Ethical questions around genetic engineering
209 | Advanced | Artificial intelligence ethics | Describe an AI-related change | How AI should be regulated
210 | Advanced | Algorithmic bias | Describe a technology that makes decisions | Whether machines can be fair
211 | Advanced | Automation and labour | Describe a job that may disappear | How societies should prepare workers for automation
212 | Advanced | Universal basic income | Describe a social support idea | Whether people should receive income without work
213 | Advanced | Future of work | Describe a future workplace | How work may change in the next 30 years
214 | Advanced | Lifelong learning | Describe a skill adults should learn | Why lifelong learning is becoming essential
215 | Advanced | Credentialism | Describe a qualification people value | Whether degrees matter too much
216 | Advanced | Knowledge economy | Describe a knowledge-based job | How knowledge economies affect inequality
217 | Advanced | Academic freedom | Describe a controversial topic in education | Why academic freedom matters
218 | Advanced | Censorship | Describe a restricted form of expression | Whether censorship is ever justified
219 | Advanced | Media regulation | Describe a media controversy | How media should be regulated
220 | Advanced | Digital monopolies | Describe a large technology company | Whether big tech has too much power
221 | Advanced | Platform economies | Describe an app-based service | How platform work affects workers' rights
222 | Advanced | Gig economy | Describe flexible work | Whether flexible work is freedom or insecurity
223 | Advanced | Consumer data | Describe targeted advertising | Who should own consumer data
224 | Advanced | Digital addiction | Describe a technology habit | Whether technology companies should protect users
225 | Advanced | Attention economy | Describe something designed to keep attention | How attention has become an economic resource
226 | Advanced | Environmental ethics | Describe a conflict between development and nature | Whether nature has rights
227 | Advanced | Climate justice | Describe a climate-related problem | Why climate change affects groups unequally
228 | Advanced | Intergenerational justice | Describe something future generations may judge us for | Our responsibilities to future generations
229 | Advanced | Food security | Describe a food supply issue | How societies can ensure stable food systems
230 | Advanced | Water politics | Describe a water-related problem | Why water may cause conflict
231 | Advanced | Energy transition | Describe a change in energy use | How societies can transition fairly
232 | Advanced | Circular economy | Describe a reusable product or system | Whether circular economies can replace consumerism
233 | Advanced | Minimalism | Describe a time you lived with less | Whether owning less improves wellbeing
234 | Advanced | Sustainable cities | Describe an environmentally friendly city feature | How urban design affects sustainability
235 | Advanced | Public transport equity | Describe a transport issue | Whether transport access is a social justice issue
236 | Advanced | Housing affordability | Describe a housing problem | Why housing markets fail some groups
237 | Advanced | Gentrification | Describe a neighbourhood that changed | How redevelopment affects local residents
238 | Advanced | Migration policy | Describe a migrant's experience | How countries should balance opportunity and control
239 | Advanced | Brain drain | Describe a person who moved for work or study | How migration affects developing countries
240 | Advanced | Cultural assimilation | Describe adapting to a new culture | Whether migrants should assimilate or preserve identity
241 | Advanced | Language preservation | Describe a local language or dialect | Why languages disappear
242 | Advanced | Cultural heritage | Describe a heritage site | How heritage should be protected from commercialisation
243 | Advanced | Global culture | Describe a global cultural trend | Whether global culture reduces diversity
244 | Advanced | Soft power | Describe something that represents a country abroad | How culture influences international relations
245 | Advanced | International cooperation | Describe a global problem | Why countries struggle to cooperate
246 | Advanced | Humanitarian aid | Describe help given after a crisis | How aid can be effective or harmful
247 | Advanced | Disaster preparedness | Describe a natural disaster or emergency | How societies should prepare for crises
248 | Advanced | Risk society | Describe a modern risk | Why modern societies are preoccupied with risk
249 | Advanced | Resilience | Describe a person or community that recovered from difficulty | How resilience can be developed
250 | Advanced | Social cohesion | Describe a community event | What holds societies together
251 | Very Advanced | Moral responsibility | Describe a difficult moral choice | Whether intention or outcome matters more
252 | Very Advanced | Collective responsibility | Describe a problem people share | How responsibility should be distributed in society
253 | Very Advanced | Individual freedom | Describe a choice people value | Where individual freedom should be limited
254 | Very Advanced | Social conformity | Describe a time people followed a trend | Why people conform to social expectations
255 | Very Advanced | Authenticity | Describe someone who seems authentic | Whether authenticity is possible online
256 | Very Advanced | Identity politics | Describe a debate about identity | How identity shapes public discussion
257 | Very Advanced | Polarisation | Describe a disagreement in society | Why societies become politically divided
258 | Very Advanced | Public reasoning | Describe a public debate | What makes public debate productive
259 | Very Advanced | Moral panic | Describe an issue people overreacted to | Why societies exaggerate some risks
260 | Very Advanced | Trust in science | Describe a scientific controversy | How public trust in science can be strengthened
261 | Very Advanced | Expertise | Describe an expert you respect | Whether experts should have more influence
262 | Very Advanced | Technocracy | Describe a decision based on expert advice | Whether experts or voters should guide policy
263 | Very Advanced | Human enhancement | Describe a technology that improves human ability | Ethical limits of human enhancement
264 | Very Advanced | Bioethics | Describe a medical innovation | How ethics should guide scientific progress
265 | Very Advanced | Age extension | Describe a health innovation | Whether longer lives would improve society
266 | Very Advanced | Neurotechnology | Describe a technology connected to the brain | How brain data should be protected
267 | Very Advanced | AI creativity | Describe something creative made by technology | Whether AI can truly be creative
268 | Very Advanced | Machine decision-making | Describe an automated decision | Who is responsible when algorithms harm people
269 | Very Advanced | Digital democracy | Describe online political participation | Whether technology strengthens democracy
270 | Very Advanced | Information overload | Describe a time you had too much information | How people can make decisions in an information-rich world
271 | Very Advanced | Deepfakes | Describe a manipulated image or video | How societies should respond to synthetic media
272 | Very Advanced | Intellectual property | Describe an original idea or creation | How ideas should be protected in the digital age
273 | Very Advanced | Open knowledge | Describe free educational material | Whether knowledge should be freely available
274 | Very Advanced | Education inequality | Describe an educational disadvantage | How education systems reproduce inequality
275 | Very Advanced | Hidden curriculum | Describe something schools teach indirectly | How schools shape values and behaviour
276 | Very Advanced | Critical thinking | Describe a time you questioned information | Whether critical thinking can be taught
277 | Very Advanced | Assessment culture | Describe a high-pressure exam | How assessment shapes learning behaviour
278 | Very Advanced | Interdisciplinary learning | Describe combining two subjects | Why complex problems require interdisciplinary thinking
279 | Very Advanced | Scientific uncertainty | Describe a prediction that changed | How people should deal with uncertainty
280 | Very Advanced | Long-term policy | Describe a problem needing long-term planning | Why governments often focus on short-term goals
281 | Very Advanced | Institutional memory | Describe an organisation that changed | Why institutions forget past mistakes
282 | Very Advanced | Bureaucracy | Describe a time you dealt with rules or paperwork | Whether bureaucracy is necessary or inefficient
283 | Very Advanced | Corruption | Describe an unfair system | How corruption damages public trust
284 | Very Advanced | Transparency | Describe a situation where information should be public | The value and limits of transparency
285 | Very Advanced | Accountability | Describe someone taking responsibility | How accountability should work in organisations
286 | Very Advanced | Restorative justice | Describe a conflict that was resolved | Whether punishment or restoration is more effective
287 | Very Advanced | Prison reform | Describe a social problem related to crime | How justice systems should balance safety and rehabilitation
288 | Very Advanced | Social surveillance | Describe being monitored in public or online | Whether surveillance makes societies safer
289 | Very Advanced | Rights and responsibilities | Describe a right people value | How rights relate to social duties
290 | Very Advanced | Human rights | Describe a human rights issue | Why human rights are difficult to enforce globally
291 | Very Advanced | Global governance | Describe an international organisation | Whether global institutions can solve global problems
292 | Very Advanced | Peace and conflict | Describe a conflict you learned about | How conflicts can be prevented
293 | Very Advanced | Resource scarcity | Describe a limited resource | How scarcity changes human behaviour
294 | Very Advanced | Degrowth | Describe a simpler lifestyle | Whether economic growth should always be the goal
295 | Very Advanced | Post-consumer society | Describe a time you avoided buying something | What a society beyond consumerism might look like
296 | Very Advanced | Future education | Describe how learning may change | Whether future education will be personalised by AI
297 | Very Advanced | Future cities | Describe a city of the future | How cities should adapt to climate and technology
298 | Very Advanced | Future identity | Describe how people may define identity in the future | How technology may change human identity
299 | Very Advanced | Future ethics | Describe a future ethical problem | How societies should prepare for ethical dilemmas
300 | Very Advanced | Future civilisation | Describe the kind of society you hope will exist | What makes a civilisation successful or fragile
`;

function parseSeeds(): Seed[] {
  const seeds = SEED_SOURCE.trim().split(/\r?\n/).map((line) => {
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length !== 5) throw new Error(`Invalid seed row: ${line}`);
    return {
      id: parts[0],
      level: parts[1],
      part1Topic: parts[2],
      part2CueCard: parts[3],
      part3Focus: parts[4],
    };
  });
  if (seeds.length !== 300) throw new Error(`Expected 300 speaking seeds, found ${seeds.length}.`);
  return seeds;
}

function targetBand(level: string) {
  if (level === "Easy") return 5.5;
  if (level === "Easy-Intermediate") return 6.5;
  if (level === "Intermediate") return 7;
  if (level === "Upper-Intermediate") return 7.5;
  if (level === "Advanced") return 8.5;
  return 9;
}

function relatedPart1Topics(seed: Seed) {
  const topic = seed.part1Topic.toLowerCase();
  if (seed.level === "Easy") return [seed.part1Topic, `${topic} in daily life`, `personal preferences about ${topic}`];
  if (seed.level === "Easy-Intermediate") return [seed.part1Topic, `local experiences with ${topic}`, `personal choices about ${topic}`];
  if (seed.level === "Intermediate") return [seed.part1Topic, `${topic} in learning and work`, `social life connected with ${topic}`];
  if (seed.level === "Upper-Intermediate") return [seed.part1Topic, `${topic} in society`, `change related to ${topic}`];
  if (seed.level === "Advanced") return [seed.part1Topic, `${topic} in public life`, `future trends in ${topic}`];
  return [seed.part1Topic, `ideas and values around ${topic}`, `future society and ${topic}`];
}

function part1Questions(seed: Seed) {
  const [topic, relatedA, relatedB] = relatedPart1Topics(seed);
  return [
    `Do you often think about ${topic.toLowerCase()} in your daily life?`,
    `Did you like ${topic.toLowerCase()} when you were younger?`,
    `What do people in your area usually say about ${topic.toLowerCase()}?`,
    `Would you like to learn more about ${topic.toLowerCase()} in the future?`,
    `How important is ${relatedA} to you?`,
    `Do you prefer doing things related to ${relatedA} alone or with other people?`,
    `Has your opinion about ${relatedA} changed in recent years?`,
    `What kind of ${relatedB} do you enjoy most?`,
    `Do your friends or family influence your ${relatedB}?`,
    `Would you like your ${relatedB} to change in the future?`,
  ];
}

function cueBullets(seed: Seed) {
  const cue = seed.part2CueCard.replace(/^Describe\s+/i, "").replace(/\.$/, "");
  return [
    `what or who it is, and when or where you first experienced it`,
    `what happened, or what it is like in real life`,
    `why it matters to you or to other people`,
    `how you felt about it and why you remember it`,
  ].map((bullet) => `${bullet} (${cue})`);
}

function part2FollowUps(seed: Seed) {
  const cue = seed.part2CueCard.replace(/^Describe\s+/i, "").toLowerCase();
  return [
    `Would you like to have a similar experience with ${cue} again?`,
    `Do people your age usually talk about ${cue}?`,
  ];
}

function part3Questions(seed: Seed) {
  const focus = seed.part3Focus.replace(/\.$/, "");
  const topic = seed.part1Topic.toLowerCase();
  if (seed.level === "Easy" || seed.level === "Easy-Intermediate") {
    return [
      `In your opinion, why is ${topic} important to many people?`,
      `How does ${focus.charAt(0).toLowerCase() + focus.slice(1)} affect everyday life?`,
      `Do younger and older people think differently about ${topic}?`,
      `What problems can happen when people do not understand ${topic} well?`,
      `How might ${topic} change in the future?`,
      `What should schools, families, or communities do to help people make better choices about ${topic}?`,
    ];
  }

  if (seed.level === "Intermediate" || seed.level === "Upper-Intermediate") {
    return [
      `To what extent does ${focus.charAt(0).toLowerCase() + focus.slice(1)} shape people's behaviour?`,
      `What social or economic factors make ${topic} more important today than in the past?`,
      `How do attitudes toward ${topic} differ between generations or cultures?`,
      `What are the main causes and consequences of poor decisions related to ${topic}?`,
      `How is ${topic} likely to develop over the next decade?`,
      `Which is more effective for improving outcomes related to ${topic}: individual responsibility or institutional support?`,
    ];
  }

  return [
    `How far can ${focus.charAt(0).toLowerCase() + focus.slice(1)} be explained by wider social structures rather than individual choice?`,
    `What tensions or trade-offs are created when societies try to manage issues connected with ${topic}?`,
    `How might different cultural, economic, or political contexts produce different views of ${topic}?`,
    `What long-term consequences could emerge if decision-makers misunderstand ${topic}?`,
    `How should future policy, education, or technology respond to challenges related to ${topic}?`,
    `What criteria should be used to judge whether society is handling ${topic} responsibly?`,
  ];
}

function generatePack(seed: Seed): GeneratedPack {
  const code = `SPK300-${seed.id}`;
  const mockId = `speaking-pack-${seed.id}`;
  const title = `IELTS THUY MINH Speaking Practice Test ${seed.id}`;
  const p1 = part1Questions(seed);
  const followUps = part2FollowUps(seed);
  const p3 = part3Questions(seed);
  const questions: GeneratedQuestion[] = [];
  let sortOrder = 1;

  p1.forEach((prompt, index) => {
    questions.push({
      id: `${mockId}-part1-q${String(index + 1).padStart(2, "0")}`,
      part: "part1",
      prompt,
      preparationTime: 0,
      speakingTime: 30,
      sortOrder: sortOrder++,
    });
  });

  questions.push({
    id: `${mockId}-part2-cue`,
    part: "part2",
    prompt: `${seed.part2CueCard}.\nYou should say:\n- ${cueBullets(seed).join("\n- ")}`,
    preparationTime: 60,
    speakingTime: 120,
    sortOrder: sortOrder++,
  });

  followUps.forEach((prompt, index) => {
    questions.push({
      id: `${mockId}-part2-followup-${index + 1}`,
      part: "part2_followup",
      prompt,
      preparationTime: 0,
      speakingTime: 30,
      sortOrder: sortOrder++,
    });
  });

  p3.forEach((prompt, index) => {
    questions.push({
      id: `${mockId}-part3-q${String(index + 1).padStart(2, "0")}`,
      part: "part3",
      prompt,
      preparationTime: 0,
      speakingTime: seed.level === "Easy" ? 45 : 60,
      sortOrder: sortOrder++,
    });
  });

  const metadata = {
    code,
    difficulty: seed.level,
    topic: seed.part1Topic,
    subtopic: seed.part3Focus,
    part1QuestionCount: p1.length,
    part2CueCard: seed.part2CueCard,
    part2FollowUpCount: followUps.length,
    part3QuestionCount: p3.length,
    qaStatus: "needs_review",
    learnerVisible: false,
    publishAllowed: false,
    source: "provided_seed_list_300_speaking_modules",
    disclaimer: DISCLAIMER,
    noModelAnswersBeforeSubmit: true,
    noOfficialAffiliationClaim: true,
  };

  return {
    id: mockId,
    code,
    title,
    difficulty: seed.level,
    topic: seed.part1Topic,
    subtopic: seed.part3Focus,
    part1Topics: relatedPart1Topics(seed),
    part1Questions: p1,
    part2CueCard: {
      prompt: seed.part2CueCard,
      bullets: cueBullets(seed),
      preparationSeconds: 60,
      speakingSeconds: 120,
      followUps,
    },
    part3Questions: p3,
    metadata,
    questions,
    qaBlockers: [],
  };
}

function qaCheck(packs: GeneratedPack[]) {
  const promptMap = new Map<string, string[]>();
  for (const pack of packs) {
    for (const question of pack.questions) {
      const key = question.prompt.toLowerCase().replace(/\s+/g, " ").trim();
      promptMap.set(key, [...(promptMap.get(key) || []), `${pack.code}:${question.id}`]);
      if (question.prompt.toLowerCase().includes("official ielts")) {
        pack.qaBlockers.push("unsafe_official_wording");
      }
      if (question.prompt.length < 18) {
        pack.qaBlockers.push("weak_or_vague_prompt");
      }
    }
    if (pack.part1Questions.length < 8 || pack.part1Questions.length > 12) pack.qaBlockers.push("part1_count_out_of_range");
    if (pack.part2CueCard.bullets.length !== 4) pack.qaBlockers.push("part2_missing_four_bullets");
    if (pack.part2CueCard.followUps.length < 1 || pack.part2CueCard.followUps.length > 2) pack.qaBlockers.push("part2_followup_count_out_of_range");
    if (pack.part3Questions.length < 5 || pack.part3Questions.length > 8) pack.qaBlockers.push("part3_count_out_of_range");
  }
  for (const locations of promptMap.values()) {
    if (locations.length > 1) {
      for (const location of locations) {
        const code = location.split(":")[0];
        packs.find((pack) => pack.code === code)?.qaBlockers.push("duplicate_prompt_text");
      }
    }
  }
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function writeReports(packs: GeneratedPack[], applied: boolean) {
  const root = join(process.cwd(), "reports", "speaking-generation");
  mkdirSync(root, { recursive: true });
  const totalQuestions = packs.reduce((sum, pack) => sum + pack.questions.length, 0);
  const blockerPacks = packs.filter((pack) => pack.qaBlockers.length > 0);
  const byDifficulty = packs.reduce<Record<string, number>>((acc, pack) => {
    acc[pack.difficulty] = (acc[pack.difficulty] || 0) + 1;
    return acc;
  }, {});

  writeFileSync(join(root, "speaking-tests.json"), JSON.stringify({ generatedAt: new Date().toISOString(), applied, disclaimer: DISCLAIMER, packs }, null, 2), "utf8");

  const csvLines = [
    [
      "code",
      "title",
      "difficulty",
      "topic",
      "subtopic",
      "part1QuestionCount",
      "part2CueCard",
      "part2FollowUpCount",
      "part3QuestionCount",
      "qaStatus",
      "learnerVisible",
      "qaBlockers",
    ].join(","),
    ...packs.map((pack) =>
      [
        pack.code,
        pack.title,
        pack.difficulty,
        pack.topic,
        pack.subtopic,
        pack.part1Questions.length,
        pack.part2CueCard.prompt,
        pack.part2CueCard.followUps.length,
        pack.part3Questions.length,
        "needs_review",
        "false",
        pack.qaBlockers.join(";"),
      ].map(csvEscape).join(","),
    ),
  ];
  writeFileSync(join(root, "speaking-tests.csv"), `${csvLines.join("\n")}\n`, "utf8");

  writeFileSync(
    join(root, "summary.md"),
    [
      "# Speaking generation summary",
      "",
      `Generated: ${new Date().toISOString()}`,
      "",
      `- Packs generated: ${packs.length}`,
      `- DB applied: ${applied ? "yes" : "no"}`,
      `- Total generated question records: ${totalQuestions}`,
      `- QA status: needs_review`,
      `- Learner visible: false`,
      `- Disclaimer: ${DISCLAIMER}`,
      "",
      "## By difficulty",
      "",
      ...Object.entries(byDifficulty).map(([difficulty, count]) => `- ${difficulty}: ${count}`),
      "",
      "## Structure",
      "",
      "- Part 1: 10 familiar examiner questions across 3 topics.",
      "- Part 2: 1 cue card, 4 bullets, 60 seconds preparation, 120 seconds speaking, 2 follow-up questions.",
      "- Part 3: 6 abstract discussion questions related to Part 2.",
      "",
      "## Visibility gate",
      "",
      "- All generated modules are draft and learnerVisible=false until QA pass.",
      "- No model/sample answers are generated.",
    ].join("\n") + "\n",
    "utf8",
  );

  writeFileSync(
    join(root, "qa-blockers.md"),
    [
      "# Speaking generation QA blockers",
      "",
      `Generated: ${new Date().toISOString()}`,
      "",
      `- Packs with structural blockers: ${blockerPacks.length}`,
      `- Packs hidden pending human QA: ${packs.length}`,
      "",
      blockerPacks.length
        ? blockerPacks.map((pack) => `- ${pack.code}: ${Array.from(new Set(pack.qaBlockers)).join(", ")}`).join("\n")
        : "- No duplicate, weak, vague, unsafe official-wording, or non-IELTS-style structural blockers were detected by the generator QA pass.",
      "",
      "All packs still require human QA because qaStatus=needs_review and learnerVisible=false.",
    ].join("\n") + "\n",
    "utf8",
  );
}

async function applyToDb(packs: GeneratedPack[]) {
  let applied = 0;
  for (const pack of packs) {
    await prisma.$transaction(async (tx) => {
      const mock = await tx.prodMockTest.upsert({
        where: { id: pack.id },
        update: {
          title: pack.title,
          testType: "speaking_module",
          status: "draft",
          createdBy: CREATED_BY,
          metadataJson: JSON.stringify(pack.metadata),
        },
        create: {
          id: pack.id,
          title: pack.title,
          testType: "speaking_module",
          status: "draft",
          createdBy: CREATED_BY,
          metadataJson: JSON.stringify(pack.metadata),
        },
      });

      await tx.prodMockTestQuestion.deleteMany({ where: { mockTestId: mock.id } });
      await tx.prodMockTestSection.deleteMany({ where: { mockTestId: mock.id } });

      const part1Section = await tx.prodMockTestSection.create({
        data: {
          mockTestId: mock.id,
          skill: "speaking",
          title: "Speaking Part 1",
          timeLimitMinutes: 5,
          sortOrder: 1,
          settingsJson: JSON.stringify({ part: "part1", topics: pack.part1Topics, qaStatus: "needs_review", learnerVisible: false }),
        },
      });
      const part2Section = await tx.prodMockTestSection.create({
        data: {
          mockTestId: mock.id,
          skill: "speaking",
          title: "Speaking Part 2",
          timeLimitMinutes: 4,
          sortOrder: 2,
          settingsJson: JSON.stringify({ part: "part2", preparationSeconds: 60, speakingSeconds: 120, qaStatus: "needs_review", learnerVisible: false }),
        },
      });
      const part3Section = await tx.prodMockTestSection.create({
        data: {
          mockTestId: mock.id,
          skill: "speaking",
          title: "Speaking Part 3",
          timeLimitMinutes: 5,
          sortOrder: 3,
          settingsJson: JSON.stringify({ part: "part3", focus: pack.subtopic, qaStatus: "needs_review", learnerVisible: false }),
        },
      });

      for (const question of pack.questions) {
        await tx.prodSpeakingQuestion.upsert({
          where: { id: question.id },
          update: {
            part: question.part,
            questionPrompt: question.prompt,
            preparationTime: question.preparationTime,
            speakingTime: question.speakingTime,
            difficulty: pack.difficulty,
            targetBand: targetBand(pack.difficulty),
            reviewStatus: "needs_review",
            sourceType: SOURCE_TYPE,
            createdBy: CREATED_BY,
          },
          create: {
            id: question.id,
            part: question.part,
            questionPrompt: question.prompt,
            preparationTime: question.preparationTime,
            speakingTime: question.speakingTime,
            difficulty: pack.difficulty,
            targetBand: targetBand(pack.difficulty),
            reviewStatus: "needs_review",
            sourceType: SOURCE_TYPE,
            createdBy: CREATED_BY,
          },
        });
        const sectionId = question.part === "part1" ? part1Section.id : question.part === "part3" ? part3Section.id : part2Section.id;
        await tx.prodMockTestQuestion.create({
          data: {
            mockTestId: mock.id,
            sectionId,
            questionId: question.id,
            sortOrder: question.sortOrder,
          },
        });
      }
    });
    applied += 1;
  }
  return applied;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const seeds = parseSeeds();
  const packs = seeds.map(generatePack);
  qaCheck(packs);
  const applied = dryRun ? 0 : await applyToDb(packs);
  writeReports(packs, !dryRun);
  console.log(JSON.stringify({
    ok: true,
    dryRun,
    packs: packs.length,
    applied,
    questionRecordsPerPack: packs[0]?.questions.length ?? 0,
    totalQuestionRecords: packs.reduce((sum, pack) => sum + pack.questions.length, 0),
    packsWithQaBlockers: packs.filter((pack) => pack.qaBlockers.length > 0).length,
    learnerVisible: 0,
    qaStatus: "needs_review",
    reports: [
      "reports/speaking-generation/summary.md",
      "reports/speaking-generation/speaking-tests.json",
      "reports/speaking-generation/speaking-tests.csv",
      "reports/speaking-generation/qa-blockers.md",
    ],
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
