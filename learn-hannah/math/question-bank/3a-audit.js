window.MATH_SOURCE_AUDIT={
  "reviewDate": "2026-12-05",
  "status": "partial; source pages read, original PDF download failed; no unlicensed full papers redistributed",
  "sources": {
    "T": {
      "title": "田中國小111三上期末",
      "url": "https://www.maiyajiaoan.com/wiki/29556.html",
      "status": "text-reviewed",
      "items": "I-1,3–5; II-1–5,7; III"
    },
    "X": {
      "title": "興南國小109三上期末",
      "url": "https://www.maiyajiaoan.com/wiki/25910.html",
      "status": "text-reviewed",
      "items": "I-2,3,5; II-5,7; V-3,4"
    },
    "A": {
      "title": "安和國小109三上期末",
      "url": "https://www.maiyajiaoan.com/wiki/24912.html",
      "status": "text-reviewed",
      "items": "I-2,4–6; II-2,3"
    },
    "G": {
      "title": "草漯國小108三上期末",
      "url": "https://www.maiyajiaoan.com/wiki/41882.html",
      "status": "text-reviewed",
      "items": "I-4,5; II-3,5–7; I/II 裝箱題與安和重複，不重複計數"
    },
    "N": {
      "title": "南一115教材特色公開試閱",
      "url": "https://naniexpo.nani.com.tw/uploads/pdf/20260312_201522_a7685f782810.pdf",
      "status": "text-and-page-13-image-reviewed; PDF download DNS failed",
      "items": "pp22–23, 角、容量、餘數"
    },
    "M": {
      "title": "國教院/中教大數學教學中心容量教案",
      "url": "https://mathcenter.ntcu.edu.tw/download.php?dir=news&filename=a363afdf6a3393807e793840d0da9b77.pdf",
      "status": "text-reviewed; screenshot redirected",
      "items": "第3頁教學目標，非考卷"
    },
    "H": {
      "title": "海山國小教育大市集三上期末",
      "url": "https://market.cloud.edu.tw/resources/web/1627013",
      "status": "index-only; CC BY-NC-ND; not used as question content"
    },
    "I": {
      "title": "aniMath學校試卷索引",
      "url": "https://www.animath.com.tw/freewabao",
      "status": "index-only",
      "pending": [
        "建德113",
        "中正112",
        "中正111",
        "田中111（另有文字版已讀）"
      ]
    }
  },
  "patterns": {
    "angle": {
      "classify": {
        "source": "T II-2",
        "values": [
          [
            "銳角",
            45
          ],
          [
            "直角",
            90
          ],
          [
            "鈍角",
            135
          ]
        ]
      },
      "rounded": {
        "source": "N p22",
        "shapes": [
          "兩直線相交",
          "圓弧轉彎"
        ]
      },
      "equal": {
        "source": "T I-1",
        "angle": 90
      }
    },
    "area": {
      "unit": {
        "source": "T I-3",
        "side": 1
      },
      "compare": {
        "source": "T II-3",
        "numberOfFigures": 4
      },
      "count": {
        "source": "T II-3",
        "unit": "平方公分"
      }
    },
    "division": {
      "rem": [
        {
          "source": "X II-5",
          "n": 47,
          "d": 8
        },
        {
          "source": "X V-3",
          "n": 70,
          "d": 8
        },
        {
          "source": "N p23",
          "n": 16,
          "d": 5
        },
        {
          "source": "N p23",
          "n": 45,
          "d": 7
        },
        {
          "source": "T III",
          "n": 62,
          "d": 9
        }
      ],
      "exact": [
        {
          "source": "A I-6",
          "n": 36,
          "d": 4
        },
        {
          "source": "A I-6",
          "n": 30,
          "d": 5
        },
        {
          "source": "A I-6",
          "n": 21,
          "d": 3
        },
        {
          "source": "A I-6",
          "n": 72,
          "d": 9
        }
      ]
    },
    "capacity": {
      "remaining": [
        {
          "source": "N p22",
          "n": 1000,
          "m": 120
        },
        {
          "source": "N p22",
          "n": 4000,
          "m": 1850
        },
        {
          "source": "N p22",
          "n": 5960,
          "m": 1780
        }
      ]
    },
    "fraction": {
      "fold": [
        {
          "source": "A I-5",
          "folds": 3
        },
        {
          "source": "G II-3",
          "folds": 2
        }
      ],
      "sequence": {
        "source": "T II-5",
        "denominator": 12,
        "first": 4,
        "last": 7
      },
      "whole": {
        "source": "G I-5",
        "denominator": 5
      },
      "parts": {
        "source": "T II-1",
        "d": 8,
        "n": 1,
        "m": 3
      }
    }
  }
};
