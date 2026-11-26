[![competition](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=competition)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/zrm4/uk-national-statistics-site-20261126/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rank)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/zrm4/uk-national-statistics-site-20261126/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=reward)

# UK in Numbers

A static national statistics portal that presents key Office for National Statistics (ONS) indicators for the United Kingdom as clean, fast, dependency-free HTML pages. All charts are inline SVG generated at build time, there is no client-side JavaScript, and the entire site is built from the ONS time series stored in `data/ons.json`.

## What the site contains

The built site consists of an index page plus five indicator pages:

- `index.html` — overview with a hero section and a grid of indicator cards, each showing the latest value, latest period, and an inline SVG sparkline
- `ukpop.html` — UK population, mid-year estimate (people)
- `cpi.html` — CPI annual inflation rate, UK (%)
- `unemp.html` — UK unemployment rate (%)
- `gdpq.html` — Quarterly GDP growth, UK (%)
- `gdplvl.html` — GDP at current market prices, UK (£ million)

Each detail page shows a large latest-value headline, a description, a responsive inline SVG line chart, and a full data table (most recent first, capped at the last 60 rows).

## Building the site

Requirements: Node 22. No npm dependencies and no network access are needed.

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The build reads `data/ons.json` and `data/ons_sources.json` and writes `index.html`, the five indicator pages, and `style.css` into the directory named by the `MAKEFUN_OUTPUT_DIR` environment variable (default `./out` if unset).

## Data sources

All data comes from the [Office for National Statistics (ONS)](https://www.ons.gov.uk). The series used are:

| Series id | Title | Unit |
| --- | --- | --- |
| `ukpop` | UK population, mid-year estimate | people |
| `cpi` | CPI annual inflation rate, UK | % |
| `unemp` | UK unemployment rate | % |
| `gdpq` | Quarterly GDP growth, UK | % |
| `gdplvl` | GDP at current market prices, UK | GBP million |

## Sources

- [ONS series UKPOP (dataset POP), Mid-year population estimates](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/timeseries/ukpop/pop/data)
- [ONS series D7G7 (dataset MM23), Consumer price inflation](https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23/data)
- [ONS series MGSX (dataset LMS), Labour Market Statistics](https://www.ons.gov.uk/employmentandlabourmarket/peoplenotinwork/unemployment/timeseries/mgsx/lms/data)
- [ONS series IHYQ (dataset QNA), GDP quarterly growth](https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/ihyq/qna/data)
- [ONS series ABMI (dataset QNA)](https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/abmi/qna/data)
