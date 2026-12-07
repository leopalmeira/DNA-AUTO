# DNA AUTO — Beacon BLE veicular

## Conceito

O telefone não precisa fazer o pareamento Bluetooth clássico. O Beacon anuncia repetidamente pacotes BLE (*advertising*); o APK Android faz a varredura filtrada e reconhece o identificador cadastrado. A modalidade escolhida para a primeira implementação é iBeacon, compatível com BLE 4.x e BLE 5.x. **Bluetooth 5.0 não é requisito**: o importante é o Beacon transmitir anúncios iBeacon padrão e permitir configurar UUID, Major e Minor.

## QR Code canônico v1

`dnaauto://beacon?v=1&protocol=ibeacon&uuid=<UUID>&major=<0..65535>&minor=<0..65535>&id=<32 hex>`

- UUID identifica o namespace DNA AUTO.
- Major/Minor distinguem unidade/lote ou unidade específica.
- `id` é o identificador lógico único gerado pelo sistema DNA AUTO.
- O parser local está em `scripts/dna-beacon-protocol.js`; testes em `test/beacon_protocol.test.js`.

O QR Code **não é segredo nem prova criptográfica**: pode ser fotografado/copiadο. A etapa de cadastro precisa exigir autenticação e uma operação de associação autorizada pelo servidor. UUID/Major/Minor estáticos também podem ser clonados por um transmissor BLE programável. Para proteção contra clonagem deliberada, será necessário Beacon com payload rotativo/autenticado ou desafio-resposta GATT, normalmente mais caro e com requisitos diferentes.

## Regra de quilometragem

1. Beacon associado ao veículo e à conta.
2. APK detecta o anúncio BLE correspondente, com filtro por UUID/Major/Minor e validação do identificador cadastrado.
3. GPS fornece amostras válidas e movimento coerente.
4. Somente segmentos com presença BLE confirmada acumulam quilômetros.
5. Ao perder o Beacon, fechar o segmento; descartar amostras GPS que cruzem o intervalo sem presença.
6. BLE presente com veículo parado soma zero.
7. GPS sem Beacon é diagnóstico, nunca quilometragem confirmada.
8. PWA/browser não promete rastreamento BLE contínuo em segundo plano; esse modo exige APK nativo.

## Plano Android

- Solicitar `BLUETOOTH_SCAN` e `BLUETOOTH_CONNECT` em Android 12+; permissões Bluetooth legadas e localização conforme a versão Android e a política de uso dos resultados.
- Não declarar `neverForLocation` sem avaliar os filtros: Android documenta que isso pode filtrar alguns beacons.
- Fazer scan BLE filtrado, com política de found/lost e janela de tolerância para perdas momentâneas.
- Manter serviço nativo foreground associado ao monitoramento de localização e restaurar o monitoramento após reinício autorizado.
- Tratar Bluetooth desligado, permissão revogada, localização desligada, processo encerrado e restrições de bateria como estados explícitos no app.
- Validar em aparelhos físicos; não prometer funcionamento absoluto sob encerramento forçado pelo usuário ou políticas agressivas do fabricante.

## Próximas etapas de integração

1. Tela de leitura QR no app cliente e chamada autenticada de cadastro/associação no servidor.
2. Persistência do Beacon autorizado por veículo/conta no backend.
3. Scanner BLE nativo e eventos found/lost no serviço Android.
4. Gate no acumulador GPS nativo e no classificador/sincronizador do servidor.
5. Previsão de manutenção com média móvel de km/dia após acumular amostra suficiente.
6. Testes de integração e builds APK em Android 10–15.

## Escolha de compra

Buscar Beacon iBeacon configurável, com UUID/Major/Minor editáveis, intervalo de anúncio ajustável, bateria substituível e manual/app de configuração. Não comprar apenas pela descrição “Bluetooth 5.0”: confirmar explicitamente suporte a **iBeacon advertising** e configuração dos campos.
