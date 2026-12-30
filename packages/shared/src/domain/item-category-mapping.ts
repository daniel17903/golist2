export const supportedCategoryLanguages = ["en", "de", "es"] as const;

export type CategoryLanguage = (typeof supportedCategoryLanguages)[number];

export const defaultCategoryLanguage: CategoryLanguage = "en";

export const categoryOrderById: Record<string, number> = {
  fruitsVegetables: 1,
  bread: 2,
  milkCheese: 3,
  meatFish: 4,
  cereals: 5,
  spicesCanned: 6,
  sweetsSnacks: 7,
  beverages: 8,
  household: 9,
  convenienceProductFrozen: 10,
  other: 11,
};

type CategoryEntry = {
  assetFileName: string;
  matchingNames: string[];
  category: string;
};

const categoryEntriesDe: CategoryEntry[] = [
  {
    "assetFileName": "apple",
    "matchingNames": [
      "apfel",
      "äpfel",
      "aepfel",
      "obst",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "banana",
    "matchingNames": [
      "banane",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "flasche",
      "getränke",
      "wasser",
      "sprudel",
      "bier",
      "wein",
      "cola",
      "fanta",
      "limo",
      "limonade",
      "sprite",
      "apfelschorle",
      "pils",
      "hefeweizen",
      "red bull",
      "trinken",
      "joghurtdrink",
      "joghurt drink",
      "cappuccino",
      "kombucha",
      "aperol",
      "energydrink",
      "sekt",
      "champagner",
      "prosecco",
      "whisky",
      "wodka",
      "schnaps",
      "likör",
      "radler",
      "spezi",
      "tonic",
      "schorle",
      "smoothie",
      "kefir",
      "ayran",
      "nektar",
      "trinkjoghurt",
      "energy drink",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "öl",
      "oel",
      "essig",
      "sojasoße",
      "sojasosse",
      "soja sosse",
      "soja soße",
      "mayonnaise",
      "mayo",
      "ketchup",
      "remoulade",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "insektenspray",
      "insektenschutz",
      "insektengitter",
      "box",
      "spülmaschinen tabs",
      "spülmaschinen-tabs",
      "spülmaschinen salz",
      "spülmaschinen-salz",
      "müsli",
      "muesli",
      "granola",
      "tempos",
      "taschentücher",
      "kaugummi",
      "geschirrspültaps",
      "speisestärke",
      "kakaopulver",
      "zwieback",
      "caotina",
      "waschmittel",
      "waschpulver",
      "flüssigwaschmittel",
      "fluessigwaschmittel",
      "sojagranulat",
      "sonnenblumengranulat",
    ],
    "category": "household",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "granulat",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "flour",
    "matchingNames": [
      "mehl",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "bread",
    "matchingNames": [
      "brot",
      "brötchen",
      "laugenstange",
      "semmel",
      "baguette",
      "ekmek",
      "knorzen",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "can",
    "matchingNames": [
      "bohnen",
      "dose",
      "kichererbsen",
      "dosentomaten",
      "tomatendose",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "carrot",
    "matchingNames": [
      "karotte",
      "pastinake",
      "rübe",
      "ruebe",
      "rettich",
      "möhre",
      "gemüse",
      "gemuese",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "samen",
      "körner",
      "linsen",
      "erbsen",
      "hirse",
      "haferflocken",
      "quinoa",
      "bulgur",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "mais",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cup",
    "matchingNames": [
      "becher",
      "yoghurt",
      "joghurt",
      "quark",
      "saure sahne",
      "schlagsahne",
      "sahne",
      "pudding",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "glas",
    "matchingNames": [
      "glas",
      "marmelade",
      "gläser",
      "honig",
      "aufstrich",
      "sauerkraut",
      "schattenmorellen",
      "nutella",
      "hummus",
      "guacamole",
      "senf",
      "pesto",
      "tahini",
      "oliven",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "leek",
    "matchingNames": [
      "lauch",
      "porree",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "peanut",
    "matchingNames": [
      "nuss",
      "nüsse",
      "cashews",
      "cashewkerne",
      "pistazien",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "almonds",
    "matchingNames": [
      "mandel",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit",
    "matchingNames": [
      "tomate",
      "orange",
      "mandarine",
      "nektarine",
      "pfirsich",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dead_cow",
    "matchingNames": [
      "fleisch",
      "hackfleisch",
      "steak",
      "rinder",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_pig",
    "matchingNames": [
      "wurst",
      "schinken",
      "speck",
      "bacon",
      "würstchen",
      "würste",
      "fleischkäs",
      "leberkäs",
      "salami",
      "lyoner",
      "wiener",
      "aufschnitt",
      "schweine",
      "mett",
      "schnitzel",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_chicken",
    "matchingNames": [
      "hühnchen",
      "pute",
      "chicken",
      "hühner",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "fish",
    "matchingNames": [
      "fisch",
      "lachs",
      "forelle",
      "barsch",
      "hecht",
      "dorade",
      "hering",
      "kabeljau",
      "dorsch",
      "karpfen",
      "fischstäbchen",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "cookie",
    "matchingNames": [
      "keks",
      "kekse",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "pepper",
    "matchingNames": [
      "paprika",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "onion",
    "matchingNames": [
      "zwiebel",
      "schalotte",
      "frühlingszwiebeln",
      "frühlingszwiebel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pear",
    "matchingNames": [
      "birne",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cabbage",
    "matchingNames": [
      "kohl",
      "wirsing",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "broccoli",
    "matchingNames": [
      "brokkoli",
      "broccoli",
      "brokoli",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "eggplant",
    "matchingNames": [
      "aubergine",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "salad",
    "matchingNames": [
      "salat",
      "rucola",
      "spinat",
      "mangold",
      "pak choi",
      "pak choy",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chocolate",
    "matchingNames": [
      "schokolade",
      "schokostreusel",
      "schokoraspel",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "ice",
    "matchingNames": [
      "eis",
      "magnum",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "berries",
    "matchingNames": [
      "beeren",
      "himbeeren",
      "johannisbeeren",
      "heidelbeeren",
      "blaubeeren",
      "trauben",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "strawberry",
    "matchingNames": [
      "erdbeere",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "block",
    "matchingNames": [
      "tofu",
      "butter",
      "margarine",
      "rama",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "burger",
    "matchingNames": [
      "burger",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "herbs",
    "matchingNames": [
      "kräuter",
      "petersilie",
      "basilikum",
      "koriander",
      "dill",
      "minze",
      "rosmarin",
      "schnittlauch",
      "Schnittlauch",
      "thymian",
      "salbei",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pizza_cake",
    "matchingNames": [
      "pizza",
      "kuchen",
      "torte",
      "flammkuchen",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "yeast",
    "matchingNames": [
      "hefe",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "package",
    "matchingNames": [
      "backpulver",
      "natron",
      "vanillezucker",
      "trockenhefe",
      "agar-agar",
      "agar agar",
      "puddingpulver",
      "gelierzucker",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pasta",
    "matchingNames": [
      "nudeln",
      "spaghetti",
      "pasta",
      "fusilli",
      "fussili",
      "vollkorn fusilli",
      "vollkornfusilli",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "zitrone",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "potatos",
    "matchingNames": [
      "kartoffel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "garlic",
    "matchingNames": [
      "knoblauch",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "spice",
    "matchingNames": [
      "salz",
      "pfeffer",
      "gewürz",
      "gewuerz",
      "curry",
      "kurkuma",
      "zimt",
      "kümmel",
      "kuemmel",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "rice",
    "matchingNames": [
      "reis",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "paper_towel",
    "matchingNames": [
      "küchenrolle",
      "kuechenrolle",
      "zewa",
    ],
    "category": "household",
  },
  {
    "assetFileName": "toilet_paper",
    "matchingNames": [
      "klopapier",
      "klo papier",
      "toilettenpapier",
      "toiletten papier",
    ],
    "category": "household",
  },
  {
    "assetFileName": "baking_paper",
    "matchingNames": [
      "backpapier",
      "back papier",
      "frischhaltefolie",
    ],
    "category": "household",
  },
  {
    "assetFileName": "mushroom",
    "matchingNames": [
      "pilz",
      "champignon",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "papaya",
    "matchingNames": [
      "papaya",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "rhubarb",
    "matchingNames": [
      "rhabarber",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tetrapack",
    "matchingNames": [
      "milch",
      "saft",
      "haferdrink",
      "hafer drink",
      "soja drink",
      "sojadrink",
      "mandeldrink",
      "mandel drink",
      "reisdrink",
      "reis drink",
      "eistee",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "egg",
    "matchingNames": [
      "eier",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "coffee_beans",
    "matchingNames": [
      "kaffee",
      "espresso",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "tea",
    "matchingNames": [
      "tee",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "sugar",
    "matchingNames": [
      "zucker",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "cheese",
    "matchingNames": [
      "käse",
      "kaese",
      "mozarella",
      "parmesan",
      "gauda",
      "edamer",
      "feta",
      "emmentaler",
      "cheddar",
      "brie",
      "camembert",
      "appenzeller",
      "halloumi",
      "manchego",
      "tilsiter",
      "ricotta",
      "caprice dieux",
      "mozzarella",
      "blauschimmelkäse",
      "blauschimmel",
      "gorgonzola",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "asparagus",
    "matchingNames": [
      "spargel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "gnocchi",
    "matchingNames": [
      "gnocchi",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "pumpkin",
    "matchingNames": [
      "kürbis",
      "kuerbis",
      "hokkaido",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "beetroot",
    "matchingNames": [
      "rote bete",
      "gelbe bete",
      "rote rübe",
      "gelbe rübe",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "radish",
    "matchingNames": [
      "radieschen",
      "radieserl",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cucumber",
    "matchingNames": [
      "gurke",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dates",
    "matchingNames": [
      "dattel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "limette",
      "limetten",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "paper_bag",
    "matchingNames": [
      "tüte",
      "tuete",
    ],
    "category": "household",
  },
  {
    "assetFileName": "raisins",
    "matchingNames": [
      "rosine",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit_small",
    "matchingNames": [
      "pflaume",
      "aprikose",
      "zwetschge",
      "mirabelle",
      "marille",
      "kiwi",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "seeds",
    "matchingNames": [
      "kerne",
      "flocken",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "sponge",
    "matchingNames": [
      "schwamm",
      "schwämme",
      "schwaemme",
    ],
    "category": "household",
  },
  {
    "assetFileName": "zucchini",
    "matchingNames": [
      "zucchini",
      "zuchini",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "avocado",
    "matchingNames": [
      "avocado",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "melon",
    "matchingNames": [
      "melone",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tampon",
    "matchingNames": [
      "tampon",
    ],
    "category": "other",
  },
  {
    "assetFileName": "pineapple",
    "matchingNames": [
      "ananas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "sweets",
    "matchingNames": [
      "milchschnitte",
      "chips",
      "gummibärchen",
      "süssigkeiten",
      "süßigkeiten",
      "lakritze",
      "cantuccini",
      "cracker",
      "snacks",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "cream",
    "matchingNames": [
      "haargel",
      "creme",
    ],
    "category": "household",
  },
  {
    "assetFileName": "shower_gel",
    "matchingNames": [
      "duschgel",
      "shampoo",
    ],
    "category": "household",
  },
  {
    "assetFileName": "dish_soap",
    "matchingNames": [
      "badreiniger",
      "spüli",
      "spülmittel",
      "putzmittel",
      "neutralreiniger",
    ],
    "category": "household",
  },
  {
    "assetFileName": "cherries",
    "matchingNames": [
      "kirsche",
      "kirschen",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chili",
    "matchingNames": [
      "chili",
      "chilischote",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "hot_drink",
    "matchingNames": [
      "heißgetränk",
      "kakao",
      "heissgetraenk",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "mango",
    "matchingNames": [
      "mango",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pretzel",
    "matchingNames": [
      "brezel",
      "laugenbrezel",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "stalk_celery",
    "matchingNames": [
      "staudensellerie",
      "selleriestange",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "fennel",
    "matchingNames": [
      "fenchel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "persimmon",
    "matchingNames": [
      "kaki",
      "kakis",
      "kakifrucht",
      "kakifrüchte",
      "kakifruechte",
      "sharonfrucht",
      "sharonfrüchte",
      "sharonfruechte",
      "persimone",
      "persimonen",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "baking_wafers",
    "matchingNames": [
      "oblaten",
      "oblate",
      "backoblaten",
      "backoblate",
    ],
    "category": "spicesCanned",
  },
];

const categoryEntriesEn: CategoryEntry[] = [
  {
    "assetFileName": "apple",
    "matchingNames": [
      "fruit",
      "apples",
      "apple",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "banana",
    "matchingNames": [
      "banana",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "beer",
      "wine",
      "sprite",
      "limo",
      "fantastic",
      "cola",
      "water",
      "lemonade",
      "pils",
      "hefeweizen",
      "bubble",
      "soda",
      "redbull",
      "drink",
      "sparkling water",
      "apple spritzer",
      "cappuccino",
      "kombucha",
      "aperol",
      "champagne",
      "prosecco",
      "whisky",
      "whiskey",
      "vodka",
      "liquor",
      "tonic",
      "smoothie",
      "kefir",
      "ayran",
      "drinking yogurt",
      "drinking yoghurt",
      "beverages",
      "bottle",
      "sprites",
      "red bull",
      "fanta",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "mayonnaise",
      "oil",
      "mayo",
      "vinegar",
      "ketchup",
      "soy sauce",
      "remoulade",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "dishwasher salt",
      "handkerchiefs",
      "dishwashing soaps",
      "zwieback",
      "caotina",
      "food starch",
      "dishwasher tabs",
      "cocoa powder",
      "cereal",
      "starch",
      "tempos",
      "chewing gum",
      "müsli",
      "dishwasher taps",
      "muesli",
      "granola",
      "box",
      "laundry detergent",
      "washing powder",
      "laundry powder",
      "soy granulate",
      "sunflower granulate",
    ],
    "category": "household",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "granulate",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "flour",
    "matchingNames": [
      "flour",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "bread",
    "matchingNames": [
      "lye rod",
      "lye bar",
      "semmel",
      "loaf",
      "ekmek",
      "bread",
      "roll",
      "bun",
      "baguette",
      "knorzen",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "can",
    "matchingNames": [
      "tomato can",
      "can",
      "beans",
      "canned tomatoes",
      "chickpeas",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "carrot",
    "matchingNames": [
      "carrot",
      "rettich",
      "turnip",
      "vegetables",
      "ruebe",
      "parsnip",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "lenses",
      "millet",
      "quinoa",
      "seed",
      "seeds",
      "peas",
      "bulgur",
      "oatmeal",
      "grains",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "corn",
      "sweet corn",
      "sweetcorn",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cup",
    "matchingNames": [
      "yogurt",
      "pudding",
      "whipped cream",
      "mug",
      "quark",
      "sour cream",
      "cream",
      "yoghurt",
      "cups",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "glas",
    "matchingNames": [
      "nutella",
      "pesto",
      "hummus",
      "olives",
      "spread",
      "glass",
      "morello cherries",
      "tahini",
      "sauerkraut",
      "mustard",
      "jam",
      "guacamole",
      "honey",
      "glasses",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "leek",
    "matchingNames": [
      "leek",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "peanut",
    "matchingNames": [
      "pistachios",
      "nut",
      "cashews",
      "nuts",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "almonds",
    "matchingNames": [
      "almond",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit",
    "matchingNames": [
      "tangerine",
      "nectarine",
      "peach",
      "tomato",
      "orange",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dead_cow",
    "matchingNames": [
      "flesh",
      "minced meat",
      "steak",
      "cattle",
      "meat",
      "bovine",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_pig",
    "matchingNames": [
      "bacon",
      "salami",
      "cold cuts",
      "hot dog",
      "meat cheese",
      "vienna",
      "pigs",
      "ham",
      "viennese",
      "lyon",
      "met",
      "liver cheese",
      "meatloaf",
      "sausage",
      "sausages",
      "mead",
      "schnitzel",
      "escalope",
      "escalopes",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_chicken",
    "matchingNames": [
      "chicken",
      "turkey",
      "chickens",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "fish",
    "matchingNames": [
      "cod",
      "perch",
      "fish sticks",
      "salmon",
      "herring",
      "carp",
      "sea ​​bream",
      "dorade",
      "trout",
      "fish",
      "pike",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "cookie",
    "matchingNames": [
      "cookie",
      "biscuit",
      "cookies",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "pepper",
    "matchingNames": [
      "paprika",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "onion",
    "matchingNames": [
      "onion",
      "shell",
      "shallot",
      "spring onion",
      "spring onions",
      "scallion",
      "scallions",
      "green onion",
      "green onions",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pear",
    "matchingNames": [
      "pear",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cabbage",
    "matchingNames": [
      "savoy",
      "kohl",
      "cabbage",
      "savoy cabbage",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "broccoli",
    "matchingNames": [
      "broccoli",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "eggplant",
    "matchingNames": [
      "aubergine",
      "eggplant",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "salad",
    "matchingNames": [
      "salad",
      "pak choy",
      "spinach",
      "pak choi",
      "mangold",
      "chard",
      "arugula",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chocolate",
    "matchingNames": [
      "chocolate shavings",
      "chocolate sprinkles",
      "chocolate rasps",
      "chocolate",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "ice",
    "matchingNames": [
      "magnum",
      "ice",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "berries",
    "matchingNames": [
      "berries",
      "grapes",
      "currants",
      "raspberries",
      "blueberries",
      "berry",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "strawberry",
    "matchingNames": [
      "strawberry",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "block",
    "matchingNames": [
      "margarine",
      "tofu",
      "ram",
      "butter",
      "rama",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "burger",
    "matchingNames": [
      "citizens",
      "burger",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "herbs",
    "matchingNames": [
      "parsley",
      "coriander",
      "herbs",
      "mint",
      "basil",
      "chive",
      "chives",
      "dill",
      "rosemary",
      "thyme",
      "sage",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pizza_cake",
    "matchingNames": [
      "pizza",
      "tarte",
      "cake",
      "tarte flambée",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "yeast",
    "matchingNames": [
      "yeast",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "package",
    "matchingNames": [
      "natron",
      "agar agar",
      "dry yeast",
      "jelling sugar",
      "agar-agar",
      "baking soda",
      "baking powder",
      "pudding powder",
      "jam sugar",
      "vanilla sugar",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pasta",
    "matchingNames": [
      "noodles",
      "pasta",
      "spaghetti",
      "fusilli",
      "whole wheat fusilli",
      "wholewheat fusilli",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "lemon",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "potatos",
    "matchingNames": [
      "potato",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "garlic",
    "matchingNames": [
      "garlic",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "spice",
    "matchingNames": [
      "salt",
      "caraway",
      "seasoning",
      "cinnamon",
      "cinammon",
      "kuemmel",
      "caraway seed",
      "pepper",
      "spice",
      "curry",
      "turmeric",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "rice",
    "matchingNames": [
      "rice",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "paper_towel",
    "matchingNames": [
      "kitchen roll",
      "zewa",
    ],
    "category": "household",
  },
  {
    "assetFileName": "toilet_paper",
    "matchingNames": [
      "toilet paper",
      "loo paper",
    ],
    "category": "household",
  },
  {
    "assetFileName": "baking_paper",
    "matchingNames": [
      "baking paper",
      "cling film",
      "parchment paper",
      "back paper",
    ],
    "category": "household",
  },
  {
    "assetFileName": "mushroom",
    "matchingNames": [
      "mushroom",
      "fungus",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "papaya",
    "matchingNames": [
      "papaya",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "rhubarb",
    "matchingNames": [
      "rhubarb",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tetrapack",
    "matchingNames": [
      "iced tea",
      "juice",
      "oat drink",
      "almond drink",
      "soy drink",
      "icetea",
      "rice drink",
      "milk",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "egg",
    "matchingNames": [
      "eggs",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "coffee_beans",
    "matchingNames": [
      "coffee",
      "espresso",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "tea",
    "matchingNames": [
      "tea",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "sugar",
    "matchingNames": [
      "sugar",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "cheese",
    "matchingNames": [
      "edamer",
      "goood",
      "gauda",
      "parmesan",
      "mangego",
      "helloumi",
      "appenzell",
      "camembert",
      "appenzeller",
      "emmental",
      "manchego",
      "caprice dieux",
      "tilliter",
      "brie",
      "cheddar",
      "mozzarella",
      "feta",
      "halloumi",
      "edam",
      "cheese",
      "ricotta",
      "mozarella",
      "tilsit",
      "blue cheese",
      "gorgonzola",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "asparagus",
    "matchingNames": [
      "asparagus",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "gnocchi",
    "matchingNames": [
      "gnocchi",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "pumpkin",
    "matchingNames": [
      "pumpkin",
      "hokkaido",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "beetroot",
    "matchingNames": [
      "yellow turnip",
      "yellow beets",
      "beet",
      "red beet",
      "beetroot",
      "yellow beet",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "radish",
    "matchingNames": [
      "radishes",
      "radish",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cucumber",
    "matchingNames": [
      "cucumber",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dates",
    "matchingNames": [
      "date",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "lime",
      "limes",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "paper_bag",
    "matchingNames": [
      "bag",
      "tuete",
    ],
    "category": "household",
  },
  {
    "assetFileName": "raisins",
    "matchingNames": [
      "raisin",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit_small",
    "matchingNames": [
      "kiwi",
      "apricot",
      "mirabelle",
      "plum",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "seeds",
    "matchingNames": [
      "flakes",
      "cores",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "sponge",
    "matchingNames": [
      "schwaemme",
      "sponge",
      "sponges",
    ],
    "category": "household",
  },
  {
    "assetFileName": "zucchini",
    "matchingNames": [
      "zuchini",
      "zucchini",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "avocado",
    "matchingNames": [
      "avocado",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "melon",
    "matchingNames": [
      "melon",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tampon",
    "matchingNames": [
      "tampon",
    ],
    "category": "other",
  },
  {
    "assetFileName": "pineapple",
    "matchingNames": [
      "pineapple",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "sweets",
    "matchingNames": [
      "milky way",
      "chips",
      "crisps",
      "liquorice",
      "gummy bear",
      "cracker",
      "gummy bears",
      "cantuccini",
      "snacks",
      "sweets",
      "licorice",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "cream",
    "matchingNames": [
      "hair gel",
    ],
    "category": "household",
  },
  {
    "assetFileName": "shower_gel",
    "matchingNames": [
      "shampoo",
      "shower gel",
    ],
    "category": "household",
  },
  {
    "assetFileName": "dish_soap",
    "matchingNames": [
      "dishwashing liquid",
      "cleaning supplies",
      "cleaning agent",
      "detergent",
      "bathroom cleaner",
      "neutral cleaner",
      "dishwashing",
      "dishwashing detergent",
    ],
    "category": "household",
  },
  {
    "assetFileName": "cherries",
    "matchingNames": [
      "cherry",
      "cherries",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chili",
    "matchingNames": [
      "chili",
      "chili pepper",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "hot_drink",
    "matchingNames": [
      "hot drink",
      "cocoa",
      "warm drink",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "mango",
    "matchingNames": [
      "mango",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pretzel",
    "matchingNames": [
      "pretzel",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "stalk_celery",
    "matchingNames": [
      "celery",
      "celery stalk",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "fennel",
    "matchingNames": [
      "fennel",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "persimmon",
    "matchingNames": [
      "persimmon",
      "persimmons",
      "kaki",
      "kakis",
      "sharon fruit",
      "sharon fruits",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "baking_wafers",
    "matchingNames": [
      "baking wafers",
      "baking wafer",
      "wafer paper",
      "edible wafer paper",
      "oblaten",
    ],
    "category": "spicesCanned",
  },
];

const categoryEntriesEs: CategoryEntry[] = [
  {
    "assetFileName": "apple",
    "matchingNames": [
      "fruta",
      "manzana",
      "manzanas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "banana",
    "matchingNames": [
      "plátano",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "agua",
      "agua con gas",
      "bebida de yogur",
      "yogur líquido",
      "cappuccino",
      "kombucha",
      "aperol",
      "refresco",
      "gaseosa",
      "horchata",
      "champán",
      "prosecco",
      "whisky",
      "vodka",
      "licor",
      "tónica",
      "batido",
      "kéfir",
      "ayran",
      "yogur bebible",
      "beber",
      "bebidas",
      "botella",
      "burbuja",
      "cerveza",
      "cola",
      "fanta",
      "fantástico",
      "hefeweizen",
      "limonada",
      "limusina",
      "pils",
      "reajuste salarial",
      "refresco de manzana",
      "soda",
      "sprite",
      "sprites",
      "spritzer de manzana",
      "toro rojo",
      "vino",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "bottle",
    "matchingNames": [
      "aceite",
      "ketchup",
      "mayo",
      "mayonesa",
      "remolada",
      "remoulade",
      "salsa de soja",
      "salsa de tomate",
      "vinagre",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "batidor",
      "almidón",
      "almidón alimenticio",
      "bizcocho hecho con huevos",
      "cacao en polvo",
      "caja",
      "caotina",
      "cereal",
      "chicle",
      "grifos para lavavajillas",
      "jabones para lavavajillas",
      "muesli",
      "granola",
      "müsli",
      "pastillas para lavavajillas",
      "pañuelos",
      "pestañas para el lavavajillas",
      "polvo de cacao",
      "sal para lavavajillas",
      "tempos",
      "zwieback",
      "detergente para la ropa",
      "detergente para lavar",
      "granulado de soja",
    ],
    "category": "household",
  },
  {
    "assetFileName": "box",
    "matchingNames": [
      "granulado",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "flour",
    "matchingNames": [
      "harina",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "bread",
    "matchingNames": [
      "baguette",
      "barra de lejía",
      "bollo",
      "ekmek",
      "galleta salada",
      "junquillo",
      "pan",
      "rodar",
      "rollo",
      "semmel",
      "varilla de lejía",
      "knorzen",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "can",
    "matchingNames": [
      "frijoles",
      "garbanzos",
      "lata de tomate",
      "puede",
      "pueden",
      "tomates enlatados",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "carrot",
    "matchingNames": [
      "chirivía",
      "nabo",
      "rettich",
      "ruebe",
      "verduras",
      "zanahoria",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "avena",
      "bulgur",
      "granos",
      "guisantes",
      "harina de avena",
      "lentes",
      "mijo",
      "quinoa",
      "quinua",
      "semilla",
      "semillas",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "corn",
    "matchingNames": [
      "maíz",
      "maiz",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cup",
    "matchingNames": [
      "dulce de leche",
      "ccrea agria",
      "crema",
      "crema batida",
      "cuarc",
      "nata agria",
      "nata montada",
      "pudding",
      "pudín",
      "quark",
      "taza",
      "tazas",
      "yogur",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "glas",
    "matchingNames": [
      "aceitunas",
      "chucrut",
      "difundir",
      "gafas",
      "guacamole",
      "guindas",
      "hummus",
      "humus",
      "mermelada",
      "miel",
      "mostaza",
      "nutella",
      "olivos",
      "pesto",
      "tahini",
      "untado",
      "vidrio",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "leek",
    "matchingNames": [
      "puerro",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "peanut",
    "matchingNames": [
      "anacardos",
      "nueces",
      "nuez",
      "pistachos",
      "tuerca",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "almonds",
    "matchingNames": [
      "almendra",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit",
    "matchingNames": [
      "durazno",
      "mandarina",
      "melocotón",
      "naranja",
      "nectarina",
      "tomate",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dead_cow",
    "matchingNames": [
      "bistec",
      "bovino",
      "carne",
      "carne picada",
      "filete",
      "ganado",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_pig",
    "matchingNames": [
      "bacon",
      "cerdos",
      "embutido",
      "embutidos",
      "fiambres",
      "hidromiel",
      "jamón",
      "león",
      "lyon",
      "pancho",
      "pastel de carne",
      "queso de carne",
      "queso de hígado",
      "reunió",
      "salami",
      "salchicha",
      "salchichas",
      "tocino",
      "viena",
      "vienés",
      "escalope",
      "escalopa",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "dead_chicken",
    "matchingNames": [
      "pavo",
      "pollo",
      "pollos",
      "turquía",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "fish",
    "matchingNames": [
      "arenque",
      "bacalao",
      "besugo",
      "carpa",
      "dedos de pescado",
      "dorada",
      "lucio",
      "palitos de pescado",
      "perca",
      "pescado",
      "pez",
      "pike",
      "salmón",
      "trucha",
    ],
    "category": "meatFish",
  },
  {
    "assetFileName": "cookie",
    "matchingNames": [
      "galleta",
      "galletas",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "pepper",
    "matchingNames": [
      "pimenton",
      "pimentón",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "onion",
    "matchingNames": [
      "cebolla",
      "chalote",
      "schalotte",
      "cebolleta",
      "cebollín",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pear",
    "matchingNames": [
      "pera",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cabbage",
    "matchingNames": [
      "col de milán",
      "kohl",
      "repollo",
      "saboya",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "broccoli",
    "matchingNames": [
      "brócoli",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "eggplant",
    "matchingNames": [
      "berenjena",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "salad",
    "matchingNames": [
      "acelga",
      "ensalada",
      "espinaca",
      "espinacas",
      "mangold",
      "pak choi",
      "pak choy",
      "rúcula",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chocolate",
    "matchingNames": [
      "chispas de chocolate",
      "chocolate",
      "espolvoreado de chocolate",
      "raspaduras de chocolate",
      "virutas de chocolate",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "ice",
    "matchingNames": [
      "botella doble",
      "hielo",
      "magnum",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "berries",
    "matchingNames": [
      "arándanos",
      "baya",
      "bayas",
      "frambuesas",
      "grosellas",
      "pasas de corinto",
      "uvas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "strawberry",
    "matchingNames": [
      "fresa",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "block",
    "matchingNames": [
      "manteca",
      "mantequilla",
      "margarina",
      "ram",
      "rama",
      "tofu",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "burger",
    "matchingNames": [
      "hamburguesa",
      "los ciudadanos",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "herbs",
    "matchingNames": [
      "albahaca",
      "cebollino",
      "cilantro",
      "eneldo",
      "hierbas",
      "menta",
      "perejil",
      "romero",
      "tomillo",
      "salvia",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pizza_cake",
    "matchingNames": [
      "pastel",
      "pizza",
      "tarta",
      "tarta flambeada",
    ],
    "category": "convenienceProductFrozen",
  },
  {
    "assetFileName": "yeast",
    "matchingNames": [
      "levadura",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "package",
    "matchingNames": [
      "agar agar",
      "agar-agar",
      "azúcar de vainilla",
      "azúcar gelificante",
      "levadura en polvo",
      "levadura seca",
      "mermelada de azucar",
      "natrón",
      "polvo de hornear",
      "polvo de pudín",
      "pudín en polvo",
      "bicarbonato",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "pasta",
    "matchingNames": [
      "espaguetis",
      "fideos",
      "pasta",
      "fusilli",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "limón",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "potatos",
    "matchingNames": [
      "papa",
      "patata",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "garlic",
    "matchingNames": [
      "ajo",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "spice",
    "matchingNames": [
      "alcaravea",
      "canela",
      "carvi",
      "condimento",
      "curry",
      "cúrcuma",
      "especias",
      "kuemmel",
      "pimienta",
      "sal",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "rice",
    "matchingNames": [
      "arroz",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "paper_towel",
    "matchingNames": [
      "papel de cocina",
      "zewa",
    ],
    "category": "household",
  },
  {
    "assetFileName": "toilet_paper",
    "matchingNames": [
      "papel higiénico",
    ],
    "category": "household",
  },
  {
    "assetFileName": "baking_paper",
    "matchingNames": [
      "papel de hornear",
      "papel de la espalda",
      "papel film",
      "papel para hornear",
      "papel pergamino",
      "película adhesiva",
    ],
    "category": "household",
  },
  {
    "assetFileName": "mushroom",
    "matchingNames": [
      "hongo",
      "hongos",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "papaya",
    "matchingNames": [
      "papaya",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "rhubarb",
    "matchingNames": [
      "ruibarbo",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tetrapack",
    "matchingNames": [
      "bebida de almendra",
      "bebida de almendras",
      "bebida de arroz",
      "bebida de avena",
      "bebida de soja",
      "bebida de soya",
      "jugo",
      "leche",
      "leche de avena",
      "té helado",
      "zumo",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "egg",
    "matchingNames": [
      "huevos",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "coffee_beans",
    "matchingNames": [
      "café",
      "café exprés",
      "espresso",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "tea",
    "matchingNames": [
      "té",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "sugar",
    "matchingNames": [
      "azúcar",
    ],
    "category": "spicesCanned",
  },
  {
    "assetFileName": "cheese",
    "matchingNames": [
      "appenzell",
      "appenzeller",
      "brie",
      "bueno",
      "camembert",
      "caprice dieux",
      "capricho dieux",
      "cheddar",
      "edam",
      "emmental",
      "feta",
      "gauda",
      "halloumi",
      "holaumi",
      "manchego",
      "mangego",
      "mozarella",
      "mozzarella",
      "parmesano",
      "queso",
      "queso brie",
      "queso camembert",
      "queso cheddar",
      "queso edam",
      "queso feta",
      "queso mozzarella",
      "ricotta",
      "tilitro",
      "tilsit",
      "queso azul",
      "cabrales",
      "gorgonzola",
    ],
    "category": "milkCheese",
  },
  {
    "assetFileName": "asparagus",
    "matchingNames": [
      "espárragos",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "gnocchi",
    "matchingNames": [
      "ñoquis",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "pumpkin",
    "matchingNames": [
      "calabaza",
      "hokkaido",
      "hokkaidō",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "beetroot",
    "matchingNames": [
      "nabo amarillo",
      "raíz de remolacha",
      "remolacha",
      "remolacha amarilla",
      "remolacha roja",
      "remolachas amarillas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "radish",
    "matchingNames": [
      "rábano",
      "rábanos",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "cucumber",
    "matchingNames": [
      "pepino",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "dates",
    "matchingNames": [
      "fecha",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "lemon",
    "matchingNames": [
      "cal",
      "lima",
      "limas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "paper_bag",
    "matchingNames": [
      "bolsa",
      "tuete",
    ],
    "category": "household",
  },
  {
    "assetFileName": "raisins",
    "matchingNames": [
      "pasa",
      "sultana",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "round_fruit_small",
    "matchingNames": [
      "albaricoque",
      "ciruela",
      "kiwi",
      "mirabel",
      "mirabelle",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "seeds",
    "matchingNames": [
      "copos",
      "escamas",
      "núcleos",
    ],
    "category": "cereals",
  },
  {
    "assetFileName": "sponge",
    "matchingNames": [
      "esponja",
      "esponjas",
      "schwaemme",
    ],
    "category": "household",
  },
  {
    "assetFileName": "zucchini",
    "matchingNames": [
      "calabacín",
      "zuchini",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "avocado",
    "matchingNames": [
      "aguacate",
      "palta",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "melon",
    "matchingNames": [
      "melón",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "tampon",
    "matchingNames": [
      "tampón",
    ],
    "category": "other",
  },
  {
    "assetFileName": "pineapple",
    "matchingNames": [
      "piña",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "sweets",
    "matchingNames": [
      "aperitivos",
      "bocadillos",
      "cantuccini",
      "chips",
      "dulces",
      "osito de goma",
      "osos de goma",
      "patatas fritas",
      "regaliz",
    ],
    "category": "sweetsSnacks",
  },
  {
    "assetFileName": "cream",
    "matchingNames": [
      "gel para el cabello",
    ],
    "category": "household",
  },
  {
    "assetFileName": "shower_gel",
    "matchingNames": [
      "champú",
      "gel de ducha",
    ],
    "category": "household",
  },
  {
    "assetFileName": "dish_soap",
    "matchingNames": [
      "agente de limpieza",
      "detergente",
      "detergente para lavavajillas",
      "lavar platos",
      "limpiador de baños",
      "limpiador neutro",
      "limpiando suministros",
      "líquido lavavajillas",
    ],
    "category": "household",
  },
  {
    "assetFileName": "cherries",
    "matchingNames": [
      "cereza",
      "cerezas",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "chili",
    "matchingNames": [
      "chile",
      "ají",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "hot_drink",
    "matchingNames": [
      "bebida caliente",
      "cacao",
      "infusión",
    ],
    "category": "beverages",
  },
  {
    "assetFileName": "mango",
    "matchingNames": [
      "mango",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "pretzel",
    "matchingNames": [
      "pretzel",
    ],
    "category": "bread",
  },
  {
    "assetFileName": "stalk_celery",
    "matchingNames": [
      "apio",
      "tallo de apio",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "fennel",
    "matchingNames": [
      "hinojo",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "persimmon",
    "matchingNames": [
      "caqui",
      "caquis",
      "kaki",
      "kakis",
      "persimón",
      "persimon",
      "persimones",
    ],
    "category": "fruitsVegetables",
  },
  {
    "assetFileName": "baking_wafers",
    "matchingNames": [
      "obleas",
      "oblea",
      "obleas para hornear",
    ],
    "category": "spicesCanned",
  },
];

export const categoryEntriesByLanguage: Record<CategoryLanguage, CategoryEntry[]> = {
  en: categoryEntriesEn,
  de: categoryEntriesDe,
  es: categoryEntriesEs,
};

const itemCategoryMapByLanguage: Record<CategoryLanguage, Map<string, string>> = {
  en: new Map(),
  de: new Map(),
  es: new Map(),
};

const itemIconMapByLanguage: Record<CategoryLanguage, Map<string, string>> = {
  en: new Map(),
  de: new Map(),
  es: new Map(),
};

type NormalizedCategoryMatcher = {
  normalizedName: string;
  entry: CategoryEntry;
};

const normalizeNameForMatching = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ");

const itemMatchersByLanguage: Record<CategoryLanguage, NormalizedCategoryMatcher[]> = {
  en: [],
  de: [],
  es: [],
};

// Fast path for the common case where a (normalized) item name is exactly
// equal to one of the matcher strings (e.g. a suggestion picked verbatim, or
// a repeated resolution of the same previously-typed name). A full-string
// match can never be beaten by a longer substring match (nothing can be
// longer than the whole string), so whenever this map has an entry it is
// guaranteed to be the same entry the linear scan below would have produced
// — first entry wins on a tie, matching the linear scan's array-order
// tie-break (see the `reduce` below) and the "first wins" convention already
// used for itemCategoryMapByLanguage/itemIconMapByLanguage.
const exactMatchEntryByLanguage: Record<CategoryLanguage, Map<string, CategoryEntry>> = {
  en: new Map(),
  de: new Map(),
  es: new Map(),
};

(["en", "de", "es"] as const).forEach((locale) => {
  categoryEntriesByLanguage[locale].forEach((entry) => {
    entry.matchingNames.forEach((name) => {
      const key = name.trim().toLowerCase();
      if (!key) {return;}
      if (!itemCategoryMapByLanguage[locale].has(key)) {
        itemCategoryMapByLanguage[locale].set(key, entry.category);
      }
      if (!itemIconMapByLanguage[locale].has(key)) {
        itemIconMapByLanguage[locale].set(key, entry.assetFileName);
      }

      const normalizedName = normalizeNameForMatching(name);
      if (!normalizedName) {return;}
      itemMatchersByLanguage[locale].push({ normalizedName, entry });
      if (!exactMatchEntryByLanguage[locale].has(normalizedName)) {
        exactMatchEntryByLanguage[locale].set(normalizedName, entry);
      }
    });
  });
});

// Per-language memo cache keyed by normalized item name, capped so it can't
// grow unbounded across a long-running session (e.g. many distinct,
// never-repeated item names typed over time). Callers that repeatedly
// resolve the same name (keystroke-driven adds, `findLanguageSuggestion`
// scanning the same items across candidate locales) hit this in O(1) instead
// of re-running the linear scan below.
const CATEGORY_ENTRY_MEMO_CACHE_LIMIT = 300;

const categoryEntryMemoByLanguage: Record<CategoryLanguage, Map<string, CategoryEntry | undefined>> = {
  en: new Map(),
  de: new Map(),
  es: new Map(),
};

const scanForCategoryEntry = (
  normalizedItemName: string,
  language: CategoryLanguage,
): CategoryEntry | undefined => {
  const exactMatch = exactMatchEntryByLanguage[language].get(normalizedItemName);
  if (exactMatch) {
    return exactMatch;
  }

  const matches = itemMatchersByLanguage[language].filter(({ normalizedName }) =>
    normalizedItemName.includes(normalizedName),
  );

  if (matches.length === 0) {
    return undefined;
  }

  if (matches.length === 1) {
    return matches[0]?.entry;
  }

  const endingMatches = matches.filter(({ normalizedName }) =>
    normalizedItemName.endsWith(normalizedName),
  );

  const highestPriorityMatches = endingMatches.length > 0 ? endingMatches : matches;

  return highestPriorityMatches.reduce((bestMatch, currentMatch) =>
    currentMatch.normalizedName.length > bestMatch.normalizedName.length
      ? currentMatch
      : bestMatch,
  ).entry;
};

const resolveCategoryEntryForItemName = (
  name: string,
  language: CategoryLanguage,
): CategoryEntry | undefined => {
  const normalizedItemName = normalizeNameForMatching(name);
  if (!normalizedItemName) {return undefined;}

  const memoCache = categoryEntryMemoByLanguage[language];
  if (memoCache.has(normalizedItemName)) {
    return memoCache.get(normalizedItemName);
  }

  const resolved = scanForCategoryEntry(normalizedItemName, language);

  if (memoCache.size >= CATEGORY_ENTRY_MEMO_CACHE_LIMIT) {
    // Map iteration order is insertion order, so this evicts the oldest entry.
    const oldestKey = memoCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoCache.delete(oldestKey);
    }
  }
  memoCache.set(normalizedItemName, resolved);

  return resolved;
};

export const getCategoryIdForItemName = (
  name: string,
  language: CategoryLanguage = defaultCategoryLanguage,
): string | undefined => {
  const resolvedEntry = resolveCategoryEntryForItemName(name, language);
  if (resolvedEntry) {
    return resolvedEntry.category;
  }

  const key = name.trim().toLowerCase();
  return itemCategoryMapByLanguage[language].get(key);
};


export const getIconNameForItemName = (
  name: string,
  language: CategoryLanguage = defaultCategoryLanguage,
): string | undefined => {
  const resolvedEntry = resolveCategoryEntryForItemName(name, language);
  if (resolvedEntry) {
    return resolvedEntry.assetFileName;
  }

  const key = name.trim().toLowerCase();
  return itemIconMapByLanguage[language].get(key);
};

export const getCategoryAndIconForItemName = (
  name: string,
  language: CategoryLanguage = defaultCategoryLanguage,
): { category: string | undefined; iconName: string | undefined } => {
  const resolvedEntry = resolveCategoryEntryForItemName(name, language);
  if (resolvedEntry) {
    return { category: resolvedEntry.category, iconName: resolvedEntry.assetFileName };
  }

  const key = name.trim().toLowerCase();
  return {
    category: itemCategoryMapByLanguage[language].get(key),
    iconName: itemIconMapByLanguage[language].get(key),
  };
};

/**
 * Infers the most likely category language for a set of item names by scoring
 * how many of the names resolve to a known category in each supported language.
 * Returns the single highest-scoring language; on a tie (or when no name
 * resolves in any language) it returns the provided fallback. Useful for
 * picking the language of an existing list when a caller did not specify one.
 */
export const detectCategoryLanguageForNames = (
  names: string[],
  fallback: CategoryLanguage = defaultCategoryLanguage,
): CategoryLanguage => {
  const scores = supportedCategoryLanguages.map((language) => ({
    language,
    score: names.reduce(
      (total, name) => (resolveCategoryEntryForItemName(name, language) ? total + 1 : total),
      0,
    ),
  }));

  const bestScore = Math.max(...scores.map(({ score }) => score));
  if (bestScore === 0) {
    return fallback;
  }

  const winners = scores.filter(({ score }) => score === bestScore);
  if (winners.length !== 1) {
    return fallback;
  }

  return winners[0]!.language;
};
