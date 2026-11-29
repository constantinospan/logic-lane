// The Word Cards deck (D29): words a 5 to 9 year old can describe, each with one picture.
// Each entry is [word, emoji]. The emoji only names which Twemoji picture was copied into pictures.svg
// (tools/word-cards/pictures.mjs); the game never shows the emoji itself. Changing this list changes the deck for a
// seed, so bump the game's version (a unit test checks this).

/** @type {readonly (readonly [string, string])[]} */
export const WORDS = [
  // Animals
  ['Dog', '🐶'], ['Cat', '🐱'], ['Mouse', '🐭'], ['Rabbit', '🐰'], ['Hamster', '🐹'], ['Fox', '🦊'],
  ['Bear', '🐻'], ['Panda', '🐼'], ['Koala', '🐨'], ['Tiger', '🐯'], ['Lion', '🦁'], ['Cow', '🐮'],
  ['Pig', '🐷'], ['Frog', '🐸'], ['Monkey', '🐵'], ['Gorilla', '🦍'], ['Orangutan', '🦧'], ['Chicken', '🐔'],
  ['Chick', '🐤'], ['Penguin', '🐧'], ['Bird', '🐦'], ['Duck', '🦆'], ['Eagle', '🦅'], ['Owl', '🦉'],
  ['Bat', '🦇'], ['Wolf', '🐺'], ['Horse', '🐎'], ['Unicorn', '🦄'], ['Zebra', '🦓'], ['Deer', '🦌'],
  ['Bee', '🐝'], ['Worm', '🪱'], ['Caterpillar', '🐛'], ['Butterfly', '🦋'], ['Snail', '🐌'], ['Ladybird', '🐞'],
  ['Ant', '🐜'], ['Spider', '🕷️'], ['Spider web', '🕸️'], ['Turtle', '🐢'], ['Snake', '🐍'], ['Lizard', '🦎'],
  ['Dinosaur', '🦕'], ['T-rex', '🦖'], ['Octopus', '🐙'], ['Squid', '🦑'], ['Prawn', '🦐'], ['Crab', '🦀'],
  ['Lobster', '🦞'], ['Fish', '🐟'], ['Pufferfish', '🐡'], ['Dolphin', '🐬'], ['Whale', '🐳'], ['Shark', '🦈'],
  ['Seal', '🦭'], ['Crocodile', '🐊'], ['Leopard', '🐆'], ['Giraffe', '🦒'], ['Elephant', '🐘'], ['Mammoth', '🦣'],
  ['Rhino', '🦏'], ['Hippo', '🦛'], ['Camel', '🐫'], ['Llama', '🦙'], ['Kangaroo', '🦘'], ['Goat', '🐐'],
  ['Sheep', '🐑'], ['Hedgehog', '🦔'], ['Squirrel', '🐿️'], ['Beaver', '🦫'], ['Sloth', '🦥'], ['Otter', '🦦'],
  ['Skunk', '🦨'], ['Badger', '🦡'], ['Raccoon', '🦝'], ['Bison', '🦬'], ['Turkey', '🦃'], ['Peacock', '🦚'],
  ['Parrot', '🦜'], ['Flamingo', '🦩'], ['Swan', '🦢'], ['Dove', '🕊️'], ['Rooster', '🐓'], ['Dodo', '🦤'],
  ['Mosquito', '🦟'], ['Fly', '🪰'], ['Beetle', '🪲'], ['Grasshopper', '🦗'], ['Jellyfish', '🪼'], ['Goose', '🪿'],
  ['Moose', '🫎'], ['Donkey', '🫏'], ['Poodle', '🐩'], ['Polar bear', '🐻‍❄️'], ['Dragon', '🐉'], ['Boar', '🐗'],
  ['Rat', '🐀'], 
  ['Scorpion', '🦂'], 
  // Animal things
  ['Feather', '🪶'], ['Paw prints', '🐾'], ['Shell', '🐚'], ['Nest', '🪹'], ['Bone', '🦴'], ['Coral', '🪸'],
  // Fruit and vegetables
  ['Apple', '🍎'], ['Pear', '🍐'], ['Orange', '🍊'], ['Lemon', '🍋'], ['Lime', '🍋‍🟩'], ['Banana', '🍌'],
  ['Watermelon', '🍉'], ['Grapes', '🍇'], ['Strawberry', '🍓'], ['Blueberries', '🫐'], ['Melon', '🍈'],
  ['Cherries', '🍒'], ['Mango', '🥭'], ['Pineapple', '🍍'], ['Coconut', '🥥'], ['Kiwi', '🥝'], ['Tomato', '🍅'],
  ['Olive', '🫒'], ['Avocado', '🥑'], ['Potato', '🥔'], ['Carrot', '🥕'], ['Corn', '🌽'], ['Chilli', '🌶️'],
  ['Pepper', '🫑'], ['Cucumber', '🥒'], ['Lettuce', '🥬'], ['Broccoli', '🥦'], ['Garlic', '🧄'], ['Onion', '🧅'],
  ['Peanuts', '🥜'], ['Beans', '🫘'], ['Chestnut', '🌰'], ['Peas', '🫛'], ['Mushroom', '🍄'], ['Green apple', '🍏'],
  // Food
  ['Bread', '🍞'], ['Croissant', '🥐'], ['Baguette', '🥖'], ['Pretzel', '🥨'], ['Bagel', '🥯'],
  ['Pancakes', '🥞'], ['Waffle', '🧇'], ['Cheese', '🧀'], ['Chicken leg', '🍗'], ['Bacon', '🥓'],
  ['Burger', '🍔'], ['Chips', '🍟'], ['Pizza', '🍕'], ['Hot dog', '🌭'], ['Sandwich', '🥪'], ['Taco', '🌮'],
  ['Burrito', '🌯'], ['Egg', '🥚'], ['Fried egg', '🍳'], ['Popcorn', '🍿'], ['Butter', '🧈'], ['Salt', '🧂'],
  ['Salad', '🥗'], ['Bowl', '🥣'], ['Rice', '🍚'], ['Sushi', '🍣'], ['Noodles', '🍜'], ['Spaghetti', '🍝'],
  ['Dumpling', '🥟'], ['Ice cream', '🍦'], ['Doughnut', '🍩'], ['Cookie', '🍪'], ['Birthday cake', '🎂'],
  ['Cupcake', '🧁'], ['Pie', '🥧'], ['Chocolate', '🍫'], ['Sweet', '🍬'], ['Lollipop', '🍭'], ['Honey', '🍯'],
  ['Milk', '🥛'], ['Baby bottle', '🍼'], ['Tea', '🍵'], ['Hot drink', '☕'], ['Juice', '🧃'], ['Ice cube', '🧊'],
  ['Cake', '🍰'], ['Soup', '🍲'], ['Tin', '🥫'], ['Rice ball', '🍙'], 
  ['Lunch box', '🍱'], ['Jar', '🫙'],
  // Kitchen
  ['Spoon', '🥄'], ['Knife and fork', '🍴'], ['Chopsticks', '🥢'], ['Plate', '🍽️'], ['Teapot', '🫖'],
  
  // Home
  ['House', '🏠'], ['Door', '🚪'], ['Window', '🪟'], ['Bed', '🛏️'], ['Sofa', '🛋️'], ['Chair', '🪑'],
  ['Toilet', '🚽'], ['Bath', '🛁'], ['Shower', '🚿'], ['Mirror', '🪞'], ['Toothbrush', '🪥'], ['Soap', '🧼'],
  ['Sponge', '🧽'], ['Toilet roll', '🧻'], ['Broom', '🧹'], ['Bucket', '🪣'], ['Basket', '🧺'],
  ['Light bulb', '💡'], ['Candle', '🕯️'], ['Clock', '🕰️'], ['Alarm clock', '⏰'], ['Watch', '⌚'],
  ['Phone', '📱'], ['Telephone', '☎️'], ['Laptop', '💻'], ['Keyboard', '⌨️'], ['Printer', '🖨️'],
  ['Television', '📺'], ['Camera', '📷'], ['Radio', '📻'], ['Battery', '🔋'], ['Plug', '🔌'], ['Key', '🔑'],
  ['Lock', '🔒'], ['Magnet', '🧲'], ['Bin', '🗑️'], ['Bricks', '🧱'], ['Rock', '🪨'],
  ['Log', '🪵'], ['Bubbles', '🫧'], ['Fan', '🪭'], ['Bell', '🔔'], ['Torch', '🔦'], ['Hourglass', '⏳'],
  ['Stopwatch', '⏱️'], ['Thermometer', '🌡️'], ['Plaster', '🩹'], ['Stethoscope', '🩺'], 
  ['Safety pin', '🧷'], ['Thread', '🧵'], ['Wool', '🧶'], ['Rope', '🪢'], ['Hook', '🪝'], 
  ['Teddy bear', '🧸'],
  // Tools
  ['Hammer', '🔨'], ['Screwdriver', '🪛'], ['Saw', '🪚'], ['Spanner', '🔧'], ['Ladder', '🪜'],
  ['Toolbox', '🧰'], ['Nut and bolt', '🔩'], ['Wheel', '🛞'], ['Microscope', '🔬'], ['Telescope', '🔭'],
  ['Magnifying glass', '🔍'], ['Compass', '🧭'], ['Abacus', '🧮'], ['Test tube', '🧪'], ['Satellite dish', '📡'],
  // School and art
  ['Scissors', '✂️'], ['Pencil', '✏️'], ['Crayon', '🖍️'], ['Pen', '🖊️'], ['Paintbrush', '🖌️'],
  ['Ruler', '📏'], ['Paper clip', '📎'], ['Book', '📖'], ['Notebook', '📓'], ['Newspaper', '📰'],
  ['Envelope', '✉️'], ['Postbox', '📮'], ['Box', '📦'], ['Calendar', '📅'], ['School bag', '🎒'],
  ['Paint palette', '🎨'], ['Map', '🗺️'], ['Globe', '🌍'], ['Graduation hat', '🎓'], ['Drawing pin', '📌'],
  ['Clipboard', '📋'], ['Bookmark', '🔖'], 
  // Party and toys
  ['Present', '🎁'], ['Balloon', '🎈'], ['Party popper', '🎉'], ['Bow', '🎀'], ['Kite', '🪁'], ['Yo-yo', '🪀'],
  ['Puzzle piece', '🧩'], ['Dice', '🎲'], ['Nesting dolls', '🪆'], ['Robot', '🤖'], ['Magic wand', '🪄'],
  ['Game controller', '🎮'], ['Joystick', '🕹️'], ['Chess', '♟️'], ['Pumpkin', '🎃'], ['Fireworks', '🎆'],
  ['Ticket', '🎟️'], ['Disco ball', '🪩'], ['Pinata', '🪅'], ['Confetti', '🎊'],
  ['Trophy', '🏆'], ['Medal', '🏅'], ['Diamond', '💎'], ['Crown', '👑'], ['Ring', '💍'], ['Coin', '🪙'],
  ['Snowman', '⛄'], ['Sparkles', '✨'], 
  // Clothes and things you wear
  ['T-shirt', '👕'], ['Jeans', '👖'], ['Dress', '👗'], ['Scarf', '🧣'], ['Gloves', '🧤'], ['Coat', '🧥'],
  ['Socks', '🧦'], ['Trainers', '👟'], ['Shoe', '👞'], ['Boot', '👢'], ['High heels', '👠'], ['Sandal', '👡'],
  ['Ballet shoes', '🩰'], ['Walking boots', '🥾'], ['Flip-flops', '🩴'], ['Top hat', '🎩'], ['Cap', '🧢'],
  ['Swimsuit', '🩱'], ['Shorts', '🩳'], ['Safety vest', '🦺'], ['Sun hat', '👒'], ['Tie', '👔'],
  ['Glasses', '👓'], ['Sunglasses', '🕶️'], ['Lipstick', '💄'], ['Handbag', '👜'], ['Purse', '👛'],
  ['Suitcase', '🧳'], ['Umbrella', '☂️'], ['Shopping bags', '🛍️'], ['Shopping trolley', '🛒'],
  ['Diving mask', '🤿'], ['Headphones', '🎧'], ['Helmet', '⛑️'], 
  // Sport
  ['Football', '⚽'], ['Basketball', '🏀'], ['Tennis', '🎾'], ['Baseball', '⚾'], ['Rugby ball', '🏉'],
  ['Volleyball', '🏐'], ['Bowling', '🎳'], ['Ping pong', '🏓'], ['Badminton', '🏸'], ['Golf', '⛳'],
  ['Cricket bat', '🏏'], ['Hockey stick', '🏒'], ['Boxing glove', '🥊'], ['Goal', '🥅'], ['Frisbee', '🥏'],
  ['Fishing rod', '🎣'], ['Ice skate', '⛸️'], ['Sledge', '🛷'], ['Skateboard', '🛹'],
  ['Roller skate', '🛼'], ['Parachute', '🪂'], ['Snowboard', '🏂'], ['Weights', '🏋️'],
  ['Dartboard', '🎯'], 
  // Things people do
  ['Swimming', '🏊'], ['Running', '🏃'], ['Walking', '🚶'], ['Dancing', '💃'], ['Climbing', '🧗'],
  ['Cartwheel', '🤸'], ['Juggling', '🤹'], ['Horse riding', '🏇'], ['Rowing', '🚣'], ['Skiing', '⛷️'],
  ['Cycling', '🚴'], ['Sleeping', '🛌'], ['Hug', '🫂'], ['Waving', '👋'], ['Clap', '👏'], ['Thumbs up', '👍'],
  ['Strong', '💪'], ['Surfing', '🏄'], 
  
  
  // Music
  ['Guitar', '🎸'], ['Piano', '🎹'], ['Violin', '🎻'], ['Trumpet', '🎺'], ['Saxophone', '🎷'], ['Drum', '🥁'],
  ['Banjo', '🪕'], ['Accordion', '🪗'], ['Maracas', '🪇'], ['Flute', '🪈'], ['Harp', '🪉'], ['Music', '🎵'],
  ['Microphone', '🎤'], ['Megaphone', '📣'], 
  // Fun places
  ['Circus', '🎪'], ['Big wheel', '🎡'], ['Roller coaster', '🎢'], ['Merry-go-round', '🎠'], ['Slide', '🛝'],
  ['Fountain', '⛲'], ['Tent', '⛺'], ['Theatre', '🎭'],
  // Make-believe
  ['Ghost', '👻'], ['Alien', '👽'], ['Superhero', '🦸'], ['Prince', '🤴'], ['Princess', '👸'], ['Mermaid', '🧜'],
  ['Fairy', '🧚'], ['Wizard', '🧙'], ['Castle', '🏰'], ['Flying saucer', '🛸'], ['Genie', '🧞'], ['Elf', '🧝'],
  // Vehicles and the road
  ['Car', '🚗'], ['Taxi', '🚕'], ['Bus', '🚌'], ['Police car', '🚓'], ['Ambulance', '🚑'], ['Fire engine', '🚒'],
  ['Lorry', '🚚'], ['Tractor', '🚜'], ['Racing car', '🏎️'], ['Motorbike', '🏍️'], ['Bicycle', '🚲'],
  ['Scooter', '🛴'], ['Train', '🚂'], ['Tram', '🚊'], ['Helicopter', '🚁'], ['Plane', '✈️'], ['Rocket', '🚀'],
  ['Satellite', '🛰️'], ['Sailing boat', '⛵'], ['Speedboat', '🚤'], ['Ship', '🚢'], ['Canoe', '🛶'],
  ['Wheelchair', '🦽'], ['Bus stop', '🚏'], ['Train tracks', '🛤️'], ['Petrol pump', '⛽'], ['Traffic light', '🚦'],
  ['Anchor', '⚓'], ['Van', '🚐'], ['Pickup truck', '🛻'], ['Cable car', '🚡'], ['Ferry', '⛴️'],
  ['Motor scooter', '🛵'], 
  ['Roadworks', '🚧'], ['Stop sign', '🛑'], ['Motorway', '🛣️'],
  // Weather, sky and space
  ['Sun', '☀️'], ['Moon', '🌙'], ['Star', '⭐'], ['Cloud', '☁️'], ['Rain', '🌧️'], ['Snowflake', '❄️'],
  ['Lightning', '⚡'], ['Tornado', '🌪️'], ['Rainbow', '🌈'], ['Wind', '🌬️'], ['Fire', '🔥'], ['Water drop', '💧'],
  ['Planet', '🪐'], ['Full moon', '🌕'], ['Shooting star', '🌠'], ['Comet', '☄️'], 
  ['Sunrise', '🌅'], ['Cloudy', '⛅'], ['Thunderstorm', '⛈️'], ['Snow', '🌨️'], 
  // Land and water
  ['Wave', '🌊'], ['Volcano', '🌋'], ['Mountain', '⛰️'], ['Snowy mountain', '🏔️'], ['Desert', '🏜️'],
  ['Island', '🏝️'], ['Beach', '🏖️'], ['Camping', '🏕️'],
  // Plants
  ['Cactus', '🌵'], ['Palm tree', '🌴'], ['Tree', '🌳'], ['Fir tree', '🌲'], ['Leaf', '🍁'], ['Clover', '🍀'],
  ['Seedling', '🌱'], ['Pot plant', '🪴'], ['Sunflower', '🌻'], ['Rose', '🌹'], ['Tulip', '🌷'],
  ['Flowers', '💐'], ['Wheat', '🌾'], ['Cherry blossom', '🌸'], ['Falling leaves', '🍂'],
  ['Daisy', '🌼'], 
  // Body
  ['Eyes', '👀'], ['Ear', '👂'], ['Nose', '👃'], ['Mouth', '👄'], ['Tongue', '👅'], ['Tooth', '🦷'],
  ['Hand', '✋'], ['Foot', '🦶'], ['Leg', '🦵'], ['Brain', '🧠'], ['Heart', '❤️'], ['Footprints', '👣'],
  ['Fingerprint', '🫆'], 
  // People and jobs
  ['Baby', '👶'], ['Child', '🧒'], ['Grandad', '👴'], ['Granny', '👵'], ['Family', '👪'], ['Doctor', '🧑‍⚕️'],
  ['Teacher', '🧑‍🏫'], ['Chef', '🧑‍🍳'], ['Farmer', '🧑‍🌾'], ['Firefighter', '🧑‍🚒'], ['Police officer', '👮'],
  ['Astronaut', '🧑‍🚀'], ['Pilot', '🧑‍✈️'], ['Scientist', '🧑‍🔬'], ['Artist', '🧑‍🎨'], ['Singer', '🧑‍🎤'],
  ['Builder', '👷'], ['Mechanic', '🧑‍🔧'], ['Detective', '🕵️'], 
  ['Student', '🧑‍🎓'],
  ['Bride', '👰'], 
  // Buildings and places
  ['School', '🏫'], ['Hospital', '🏥'], ['Shop', '🏪'], ['Factory', '🏭'], ['Stadium', '🏟️'], ['Hut', '🛖'],
  ['Hotel', '🏨'], 
  ['Houses', '🏘️'], ['Bridge', '🌉'], ['City', '🏙️'], 
  ['Crane', '🏗️'], 
  // Faces and feelings
  ['Happy', '😀'], ['Sad', '😢'], ['Angry', '😠'], ['Scared', '😨'], ['Surprised', '😮'], ['Sleepy', '😴'],
  ['Sick', '🤢'], ['Laughing', '😂'], ['Silly', '🤪'], ['In love', '😍'], ['Thinking', '🤔'],
  ['Yawn', '🥱'], ['Sneeze', '🤧'], ['Cold', '🥶'], ['Hot', '🥵'], ['Quiet', '🤫'], ['Wink', '😉'],
  ['Crying', '😭'], ['Shy', '😳'], ['Grumpy', '😤'], ['Worried', '😟'], ['Yummy', '😋'],
];

/**
 * The id of a word's picture in pictures.svg, e.g. "Ice cream" → "ice-cream".
 * @param {string} word
 * @returns {string}
 */
export function pictureId(word) {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
