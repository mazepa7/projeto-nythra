// Rolagens puras do sistema. A interface apresenta o resultado separadamente.
window.NythraOrdemParanormalDice = Object.freeze({
    rollD20() {
        return Math.floor(Math.random() * 20) + 1;
    },

    rollAttributeDice(attributeValue) {
        const hasPenalty = attributeValue <= 0;
        const diceAmount = hasPenalty ? 2 : attributeValue;
        const rolls = Array.from({ length: diceAmount }, () => this.rollD20());
        const selectedRoll = hasPenalty ? Math.min(...rolls) : Math.max(...rolls);
        return { rolls, selectedRoll, hasPenalty };
    },
});
