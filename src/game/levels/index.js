const levelModules = import.meta.glob('./level*.json', {
    eager: true,
    import: 'default'
});

export const levelCatalog = Object.values(levelModules)
    .sort((first, second) => first.id - second.id);

export function getLevelById (id)
{
    const level = levelCatalog.find((entry) => entry.id === id);
    if (!level)
    {
        throw new Error(`Unknown level id: ${id}`);
    }

    return level;
}
