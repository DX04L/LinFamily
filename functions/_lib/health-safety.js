// Wording shared by both health endpoints. Checked before any model is called.
export const emergency = '若現在有胸痛、呼吸困難、意識改變或其他急症，請立即停止活動，請旁人協助並撥打台灣 119。請勿等待線上回覆。';
export const urgent = /胸(?:口)?(?:痛|疼|悶|闷)|呼吸困[難难]|喘不[過过][氣气]|昏(?:倒|迷)|失去意[識识]|意[識识](?:不清|模糊)|嘴歪|半身[無无]力|抽搐|chestpain|unconscious|shortnessofbreath/i;
export const squash = text => String(text).normalize('NFKC').replace(/[\s\p{Cf}]/gu, '');
export const doctor = '這牽涉到用藥或診斷，我不能替你決定。請帶著健檢報告和居家紀錄，和你的主治醫師討論後再調整。';
export const steady = '我不建議斷食、極低熱量或加倍運動來抵銷。照常三餐，我們一次改一個小地方，會比較撐得久。';
