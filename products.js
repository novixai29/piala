// بيانات القائمة الأصلية؛ راجع README.md قبل تعديل الأسعار.
window.PIALA_CATALOG = {
  "categories": [
    {
      "id": "milk",
      "name": "چاي",
      "art": "assets/elements/teapot.webp"
    },
    {
      "id": "espresso",
      "name": "قهوة",
      "art": "assets/elements/espresso.webp"
    },
    {
      "id": "specialty",
      "name": "مختص",
      "art": "assets/elements/v60.webp"
    },
    {
      "id": "matcha",
      "name": "ماتشا",
      "art": "assets/elements/matcha.webp"
    },
    {
      "id": "icedtea",
      "name": "آيس تي",
      "art": "assets/elements/icedtea.webp"
    },
    {
      "id": "mocktail",
      "name": "موكتيل",
      "art": "assets/elements/mocktail.webp"
    },
    {
      "id": "hotchoc",
      "name": "هوت چوكليت",
      "art": "assets/elements/hotchoc.webp"
    }
  ],
  "products": [
    {
      "id": "piala-tea",
      "categoryId": "milk",
      "name": "چاي پيالة",
      "nameEn": "",
      "description": "مختص",
      "ingredients": [],
      "basePrice": 2000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "iraqi-tea",
      "categoryId": "milk",
      "name": "چاي عراقي",
      "nameEn": "",
      "description": "إضافات +500 د.ع: هيل · عطر · دارسين",
      "ingredients": [],
      "basePrice": 1500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "extras",
          "name": "الإضافات",
          "min": 0,
          "max": 3,
          "options": [
            {
              "id": "1",
              "name": "هيل",
              "price": 500,
              "available": true
            },
            {
              "id": "2",
              "name": "عطر",
              "price": 500,
              "available": true
            },
            {
              "id": "3",
              "name": "دارسين",
              "price": 500,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "karak",
      "categoryId": "milk",
      "name": "چاي كرك",
      "nameEn": "",
      "description": "زعفران · هيل",
      "ingredients": [
        "زعفران",
        "هيل"
      ],
      "basePrice": 3500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 2
    },
    {
      "id": "loomi",
      "categoryId": "milk",
      "name": "چاي نومي البصرة",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 2000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 3
    },
    {
      "id": "hibiscus",
      "categoryId": "milk",
      "name": "چاي كجرات",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 2000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 4
    },
    {
      "id": "flavored-tea",
      "categoryId": "milk",
      "name": "چاي منكّه",
      "nameEn": "",
      "description": "تفاح · ورد · توت · رمان · كيوي",
      "ingredients": [],
      "basePrice": 2000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "flavor",
          "name": "النكهة",
          "min": 1,
          "max": 1,
          "options": [
            {
              "id": "1",
              "name": "تفاح",
              "price": 0,
              "available": true
            },
            {
              "id": "2",
              "name": "ورد",
              "price": 0,
              "available": true
            },
            {
              "id": "3",
              "name": "توت",
              "price": 0,
              "available": true
            },
            {
              "id": "4",
              "name": "رمان",
              "price": 0,
              "available": true
            },
            {
              "id": "5",
              "name": "كيوي",
              "price": 0,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 5
    },
    {
      "id": "green-tea",
      "categoryId": "milk",
      "name": "چاي أخضر",
      "nameEn": "",
      "description": "بالنعناع أو بدونه",
      "ingredients": [],
      "basePrice": 2000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "mint",
          "name": "النعناع",
          "min": 1,
          "max": 1,
          "options": [
            {
              "id": "1",
              "name": "بالنعناع",
              "price": 0,
              "available": true
            },
            {
              "id": "2",
              "name": "بدون نعناع",
              "price": 0,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 6
    },
    {
      "id": "saffron-pistachio",
      "categoryId": "milk",
      "name": "چاي زعفران حليب فستق",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 3500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 7
    },
    {
      "id": "tea-pot",
      "categoryId": "milk",
      "name": "قوري چاي",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": null,
      "priceNote": "حسب الصنف المتوفر",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 8
    },
    {
      "id": "double-espresso",
      "categoryId": "espresso",
      "name": "إسبريسو دبل شوت",
      "nameEn": "",
      "description": "إثيوبي · برازيلي",
      "ingredients": [],
      "basePrice": 4000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": true,
      "origins": [
        {
          "id": "ethiopia",
          "name": "إثيوبي",
          "country": "إثيوبيا",
          "region": "",
          "farm": "",
          "process": "",
          "tastingNotes": [],
          "description": "",
          "price": 4000,
          "images": [],
          "available": true
        },
        {
          "id": "brazil",
          "name": "برازيلي",
          "country": "البرازيل",
          "region": "",
          "farm": "",
          "process": "",
          "tastingNotes": [],
          "description": "",
          "price": 4000,
          "images": [],
          "available": true
        }
      ],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "americano",
      "categoryId": "espresso",
      "name": "أمريكانو",
      "nameEn": "",
      "description": "برازيلي · إثيوبي",
      "ingredients": [],
      "basePrice": 5000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": true,
      "origins": [
        {
          "id": "ethiopia",
          "name": "إثيوبي",
          "country": "إثيوبيا",
          "region": "",
          "farm": "",
          "process": "",
          "tastingNotes": [],
          "description": "",
          "price": 5000,
          "images": [],
          "available": true
        },
        {
          "id": "brazil",
          "name": "برازيلي",
          "country": "البرازيل",
          "region": "",
          "farm": "",
          "process": "",
          "tastingNotes": [],
          "description": "",
          "price": 5000,
          "images": [],
          "available": true
        }
      ],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "cortado",
      "categoryId": "espresso",
      "name": "كورتادو",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 5000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 2
    },
    {
      "id": "flat-white",
      "categoryId": "espresso",
      "name": "فلات وايت",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 5000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 3
    },
    {
      "id": "latte",
      "categoryId": "espresso",
      "name": "لاتيه",
      "nameEn": "",
      "description": "بندق · فانيلا · كراميل تمر · سولتد كراميل",
      "ingredients": [],
      "basePrice": 5000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "flavor",
          "name": "النكهة",
          "min": 0,
          "max": 1,
          "options": [
            {
              "id": "1",
              "name": "بندق",
              "price": 0,
              "available": true
            },
            {
              "id": "2",
              "name": "فانيلا",
              "price": 0,
              "available": true
            },
            {
              "id": "3",
              "name": "كراميل تمر",
              "price": 0,
              "available": true
            },
            {
              "id": "4",
              "name": "سولتد كراميل",
              "price": 0,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 4
    },
    {
      "id": "spanish-latte",
      "categoryId": "espresso",
      "name": "سبانش لاتيه",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 5000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 5
    },
    {
      "id": "piala-latte",
      "categoryId": "espresso",
      "name": "لاتيه پيالة",
      "nameEn": "",
      "description": "أرابيان نايتس · زعفران تمر",
      "ingredients": [],
      "basePrice": 6000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "flavor",
          "name": "النكهة",
          "min": 1,
          "max": 1,
          "options": [
            {
              "id": "1",
              "name": "أرابيان نايتس",
              "price": 0,
              "available": true
            },
            {
              "id": "2",
              "name": "زعفران تمر",
              "price": 0,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 6
    },
    {
      "id": "v60",
      "categoryId": "specialty",
      "name": "V60",
      "nameEn": "V60",
      "description": "",
      "ingredients": [],
      "basePrice": null,
      "priceNote": "حسب المحصول",
      "images": [],
      "requiresOrigin": true,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "cold-brew",
      "categoryId": "specialty",
      "name": "كولد برو",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 7000,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "vanilla-matcha",
      "categoryId": "matcha",
      "name": "فانيلا",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 6500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "strawberry-matcha",
      "categoryId": "matcha",
      "name": "فراولة",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 6500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "mango-passion",
      "categoryId": "icedtea",
      "name": "مانكو باشن فروت",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "peach",
      "categoryId": "icedtea",
      "name": "خوخ",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "lemon",
      "categoryId": "icedtea",
      "name": "ليمون",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 2
    },
    {
      "id": "iced-hibiscus",
      "categoryId": "icedtea",
      "name": "آيس كركديه",
      "nameEn": "",
      "description": "سادة · فراولة · رمان",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [
        {
          "id": "flavor",
          "name": "النكهة",
          "min": 1,
          "max": 1,
          "options": [
            {
              "id": "1",
              "name": "سادة",
              "price": 0,
              "available": true
            },
            {
              "id": "2",
              "name": "فراولة",
              "price": 0,
              "available": true
            },
            {
              "id": "3",
              "name": "رمان",
              "price": 0,
              "available": true
            }
          ]
        }
      ],
      "available": true,
      "featured": false,
      "sortOrder": 3
    },
    {
      "id": "iced-karak",
      "categoryId": "icedtea",
      "name": "آيس كرك",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 4
    },
    {
      "id": "dirty-karak",
      "categoryId": "icedtea",
      "name": "ديرتي كرك",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 5
    },
    {
      "id": "tropical-mojito",
      "categoryId": "mocktail",
      "name": "تروبيكال موهيتو",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    },
    {
      "id": "bubbly-raspberry",
      "categoryId": "mocktail",
      "name": "بابلي رازبيري",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 1
    },
    {
      "id": "clear-refresher",
      "categoryId": "mocktail",
      "name": "كليرا ريفريشر",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 4500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 2
    },
    {
      "id": "hot-chocolate",
      "categoryId": "hotchoc",
      "name": "هوت چوكليت",
      "nameEn": "",
      "description": "",
      "ingredients": [],
      "basePrice": 3500,
      "priceNote": "",
      "images": [],
      "requiresOrigin": false,
      "origins": [],
      "optionGroups": [],
      "available": true,
      "featured": false,
      "sortOrder": 0
    }
  ]
};
