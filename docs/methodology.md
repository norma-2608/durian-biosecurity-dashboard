# Methodology

How the Durian Biosecurity Dashboard produces its results, where its data comes from, and what the results cannot tell you.

> **Demonstration only.** The demonstration risk index is not a probability of infection, a forecast of outbreaks or an official Department of Agriculture (DOA) risk classification. Its weights and thresholds are demonstration assumptions, not validated scientific parameters. The risk, disease and farm data are simulated.

This document describes the MVP as of 31 December 2026, with November 2026 as the assessment month. The dashboard's own "Method and data sources" window reads its weights, thresholds and dataset details from the files in use. If this document and that window ever differ, trust the dashboard and correct this document.

## 1. What the dashboard shows

For each of 21 districts in Malaysia, and for one disease group (*Phytophthora* spp.), it shows two separate results:

| Result | Question it answers | Made from |
| --- | --- | --- |
| **Demonstration risk index** (0 to 100) and its class | How would a transparent, weighted index rank these districts? | Five simulated factor values |
| **Climate class** | Was this district wetter or drier than ten reference districts in November 2026? | Real rainfall estimates |

The climate class never changes the index. The rainfall, humidity, temperature, disease and farm records shown in the dashboard are there for context: **none of them is used to calculate the index.**

## 2. Demonstration risk index

### Factors and weights

| Factor | Weight |
| --- | ---: |
| Rainfall suitability | 25% |
| Humidity suitability | 20% |
| Temperature suitability | 10% |
| Disease history | 25% |
| Farm vulnerability and drainage | 20% |

Each factor has a value from 0 to 100. The index is the sum of each value multiplied by its weight.

The factor values are invented for the demonstration. They are not calculated from weather, disease or farm records, because no evidence-based conversion has been agreed and the project does not invent one. The rainfall values were set by hand so that districts with more rain in November 2026 have higher values. That keeps the page consistent; it is not a scientific conversion.

### Classes and actions

| Index | Class | Indicative action |
| --- | --- | --- |
| 70 to 100 | High | Prioritise field assessment and targeted surveillance |
| 40 to less than 70 | Moderate | Increase monitoring and review farm conditions |
| 0 to less than 40 | Low | Continue routine surveillance |
| No index | Unassessed | Obtain or verify missing information |

The action depends only on the class. It is a demonstration suggestion, not official advice.

### Worked example: Bentong

| Factor | Value | Weight | Points |
| --- | ---: | ---: | ---: |
| Rainfall suitability | 60 | 0.25 | 15.0 |
| Humidity suitability | 72 | 0.20 | 14.4 |
| Temperature suitability | 58 | 0.10 | 5.8 |
| Disease history | 46 | 0.25 | 11.5 |
| Farm vulnerability and drainage | 40 | 0.20 | 8.0 |
| **Index** | | | **54.7 (Moderate)** |

### Rounding

The class comes from the unrounded index. The page shows one decimal place, so an index of 69.96 appears as 70.0 and is still Moderate.

Computers store some decimals inexactly, so an index that is exactly 70 on paper can be calculated as 69.99999999999999. The comparison with 40 and 70 therefore allows a difference of 0.000000001. This corrects computer arithmetic only: 69.99 is still Moderate.

### Missing and invalid values

- A missing factor value is never replaced with 0. The district is shown as **Unassessed**, which does not mean low risk.
- A value outside 0 to 100, or one that is not a number, is never adjusted to fit. It also gives Unassessed.

Padang Terap has no farm vulnerability value on purpose, so that the Unassessed state can always be seen.

### Current results

With the simulated values, 1 district is High (Petaling), 17 are Moderate, 2 are Low (Yan and Hulu Perak) and 1 is Unassessed (Padang Terap). These results follow from invented values and say nothing about real disease in any district.

## 3. Climate class

The class compares a district's estimated rainfall for November 2026 with the ten districts first chosen for the project: Kota Bharu, Petaling (Serdang), Yan, Segamat, Bentong, Hulu Selangor, Padang Terap, Hulu Perak, Pekan and Bandar Baharu.

| Rainfall, November 2026 | Class | Meaning |
| --- | --- | --- |
| 324 mm or more | High | On the wetter side of the ten reference districts |
| 175 mm to less than 324 mm | Moderate | On the drier side of the ten reference districts |
| Less than 175 mm | Low | Drier than all ten reference districts |
| No valid figure | Unassessed | No rainfall data |

- **324 mm** is the midpoint between the fifth and sixth wettest of the ten, Pekan (353.8 mm) and Bentong (293.8 mm), rounded to a whole number. It splits the ten into five and five.
- **175 mm** is just under Hulu Perak (175.3 mm), the driest of the ten.

The rule was agreed before the other eleven districts' results were known. It gives 15 High, 6 Moderate and no Low, and it was not changed to produce a Low.

These cut-offs compare districts in one month. They are not scientific disease thresholds, and Low means "drier than the ten", not "low risk of disease".

## 4. Data

| Dataset | Real or simulated | Period | Source |
| --- | --- | --- | --- |
| District reference points | Real | Checked December 2026 | GeoNames, Wikipedia and other public web sources, recorded for each district |
| Monthly climate | Real, model estimates | December 2025 to November 2026 | ERA5 reanalysis (ECMWF, Copernicus Climate Change Service), via [Open-Meteo.com](https://open-meteo.com/), downloaded 30 December 2026 |
| *Phytophthora* observations | **Simulated** | Three dates: 15 January, 15 June and 15 November 2026 | Made for this project |
| Farm conditions | **Simulated** | November 2026 | Made for this project |
| Risk factors | **Simulated** | November 2026 | Made for this project |

No dataset comes from DOA or MET Malaysia. Each file in `src/data` records its own source, period, licence and notes.

### Climate figures

- They are model estimates on a grid of about 25 km, not weather-station readings.
- Monthly rainfall is the sum of the daily totals. Humidity and temperature are the averages of the daily means.
- The centre of the grid cell used is 5 to 31 km from a district's reference point. For six districts (Petaling, Yan, Padang Terap, Bandar Baharu, Kuala Selangor and Barat Daya) it lies in a neighbouring district.
- Barat Daya's cell is the furthest. It is centred on the mainland, about 31 km from Balik Pulau, so its figures may not match the weather there.
- Three pairs of districts share a cell, so they have almost the same figures and the same climate class: Hulu Langat with Petaling, Barat Daya with Bandar Baharu, and Kuala Muda with Yan.

### Districts

Each district is shown as one point at a reference town, never at a farm. No village, road, farm or grower is named as a disease location. The districts were chosen for the demonstration. Being listed does not mean that disease was found there or that the district has priority.

## 5. Data checks

Every record is checked when the site is built.

- **A bad value in a climate, disease, farm or risk factor record:** the record is left out and listed in the dashboard's validation report. It is never corrected or guessed.
- **A structural fault:** the build stops, so the fault cannot reach the live site. Examples are any error in the list of districts, a dataset with no source, a record for an unknown district, or a second record where only one is expected, such as two climate records for one district and month.

Of the 378 records, one is left out: Hulu Perak's disease observation for 15 June 2026, which has an impossible incidence of 112% on purpose, to show that the check works. The page shows "No valid record" for that date.

## 6. Limitations

1. **The index is not validated.** The weights and thresholds have not been reviewed by plant-health experts or tested against outbreak records.
2. **The index does not respond to weather.** Its factor values are fixed and simulated. New rainfall data would change the charts and the climate class, not the index.
3. **The simulated data are invented.** No result should guide a real decision about a district.
4. **The climate class uses rainfall only**, for one month, relative to ten chosen districts. Different districts or another month would give different cut-offs.
5. **The climate figures are coarse.** They cannot show differences within a district.
6. **One point and one result per district** cannot show differences between farms.
7. **The data does not update by itself.** The dashboard covers one disease group and one assessment month.

The capstone's yield-loss and financial-loss estimates are not used in the dashboard, because their sources still need to be verified.

## 7. What would be needed before real use

1. Authorised surveillance and farm records from DOA, and station data from MET Malaysia.
2. An evidence-based way to turn weather measurements into factor values, with its sources cited here.
3. Expert review of the factors, weights and thresholds.
4. Testing against past outbreak records, followed by a pilot evaluation.

None of this is part of the MVP. See the roadmap in [`brief.md`](../brief.md) §16.

## 8. Where each rule lives

| Rule | File |
| --- | --- |
| Weights, thresholds, actions, climate cut-offs | [`src/lib/risk-config.ts`](../src/lib/risk-config.ts) |
| Index calculation and classes | [`src/lib/risk-engine.ts`](../src/lib/risk-engine.ts) |
| Climate class | [`src/lib/climate-class.ts`](../src/lib/climate-class.ts) |
| Data checks | [`src/lib/data-validation.ts`](../src/lib/data-validation.ts), [`src/lib/load-data.ts`](../src/lib/load-data.ts) |
| Rounding for display | [`src/lib/format.ts`](../src/lib/format.ts) |
| Tests of these rules | [`tests/`](../tests) |

When a weight, threshold, cut-off or dataset changes, update this document in the same pull request.
