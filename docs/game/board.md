# Board

City tally from the printed board. The connections are the lines drawn on it, measured from the scan (`apps/ui/src/lib/board/board-layout.json`). Allegiance is the icon on the city (NATO star Allied, globe Neutral, hammer and sickle Soviet). Background color is the region.

Each line is `City | region | allegiance | connections | safehouse`.

```
Atlanta | North America | Allied | Los Angeles, Mexico City, Toronto, Washington | no
Havana | North America | Soviet | Bogotá, Mexico City | no
Los Angeles | North America | Allied | Atlanta, Mexico City, San Francisco, Sydney | no
Mexico City | North America | Neutral | Atlanta, Bogotá, Havana, Lima, Los Angeles | no
New York | North America | Allied | London, Madrid, Toronto, Washington | no
San Francisco | North America | Allied | Los Angeles, Saigon, Tokyo, Toronto | no
Toronto | North America | Allied | Atlanta, New York, San Francisco, Washington | no
Washington | North America | Allied | Atlanta, New York, Toronto | yes
Bogotá | South America | Neutral | Buenos Aires, Havana, Lima, Mexico City, São Paulo | no
Buenos Aires | South America | Neutral | Bogotá, Lima, São Paulo | no
Lima | South America | Neutral | Bogotá, Buenos Aires, Mexico City, Santiago | no
Santiago | South America | Neutral | Lima | no
São Paulo | South America | Neutral | Bogotá, Buenos Aires, Lagos, Madrid | no
East Berlin | Europe | Soviet | Paris, Prague, Warsaw | no
Istanbul | Europe | Allied | Baghdad, Cairo, Kiev, Prague, Rome | no
Kiev | Europe | Soviet | Istanbul, Leningrad, Moscow, Warsaw | no
Leningrad | Europe | Soviet | Kiev, Moscow, Warsaw | no
London | Europe | Allied | Madrid, New York, Paris | no
Madrid | Europe | Neutral | Algiers, London, New York, Paris, São Paulo | no
Moscow | Europe | Soviet | Baghdad, Kiev, Leningrad, Novosibirsk | no
Paris | Europe | Allied | East Berlin, London, Madrid, Prague, Rome | no
Prague | Europe | Soviet | East Berlin, Istanbul, Paris, Warsaw | no
Rome | Europe | Allied | Algiers, Istanbul, Paris | no
Warsaw | Europe | Soviet | East Berlin, Kiev, Leningrad, Prague | no
Algiers | Africa | Allied | Cairo, Madrid, Rome | no
Cairo | Africa | Soviet | Algiers, Baghdad, Istanbul, Khartoum, Riyadh | no
Johannesburg | Africa | Allied | Khartoum, Leopoldville | no
Khartoum | Africa | Neutral | Cairo, Johannesburg, Lagos, Leopoldville, Riyadh | no
Lagos | Africa | Neutral | Khartoum, Leopoldville, São Paulo | no
Leopoldville | Africa | Neutral | Johannesburg, Khartoum, Lagos | no
Baghdad | Asia | Soviet | Cairo, Istanbul, Karachi, Moscow, Riyadh | no
Bangkok | Asia | Neutral | Bombay, Calcutta, Hanoi, Jakarta, Manila | no
Bombay | Asia | Neutral | Bangkok, Calcutta, Delhi, Jakarta, Karachi | no
Calcutta | Asia | Neutral | Bangkok, Bombay, Delhi, Hanoi | no
Delhi | Asia | Neutral | Bombay, Calcutta, Karachi | no
Hanoi | Asia | Soviet | Bangkok, Calcutta, Manila, Saigon, Shanghai | no
Karachi | Asia | Neutral | Baghdad, Bombay, Delhi, Riyadh | no
Novosibirsk | Asia | Soviet | Moscow, Peking | no
Peking | Asia | Soviet | Novosibirsk, Pyongyang, Shanghai | no
Pyongyang | Asia | Soviet | Peking | no
Riyadh | Asia | Neutral | Baghdad, Cairo, Karachi, Khartoum | no
Saigon | Asia | Allied | Hanoi, Manila, San Francisco, Shanghai | no
Shanghai | Asia | Soviet | Hanoi, Osaka, Peking, Saigon, Tokyo | no
Jakarta | Pacific Rim | Neutral | Bangkok, Bombay, Manila, Sydney | no
Manila | Pacific Rim | Neutral | Bangkok, Hanoi, Jakarta, Saigon, Sydney | no
Osaka | Pacific Rim | Neutral | Shanghai, Tokyo | no
Sydney | Pacific Rim | Allied | Jakarta, Los Angeles, Manila | no
Tokyo | Pacific Rim | Neutral | Osaka, San Francisco, Shanghai | no
```

## Protocols

CRANE, HADES, RABBIT, STRAW, ZEPHYR.

## Printed safehouse

Washington.

48 cities: 8 North America, 5 South America, 11 Europe, 6 Africa, 13 Asia, 5 Pacific Rim. 14 Allied, 20 Neutral, 14 Soviet.
