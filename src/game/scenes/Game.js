import { Scene } from 'phaser';
import { getLevelById, levelCatalog } from '../levels';

export class Game extends Scene
{
    config = {
        playerSpeed: 180,
        playerAcceleration: 1200,
        playerDrag: 2400,
        santaCollisionWidth: 32,
        santaCollisionHeight: 42,
        workshopAnimationDuration: 500,
        movementFrameDurationMs: 100,
        grinchCaughtFlashDuration: 500,
        grinchRespawnFadeDuration: 200
    };

    workshopColors = ['red', 'blue', 'green', 'yellow'];
    workshopShapes = [];
    powerupDefinitions = [
        { key: 'bag-space', label: '+1 Bag Space', iconKey: 'powerup-bag-space', assetPath: '/assets/power_trap/1_bag_space.png', glyph: '+1', color: 0x2f6b4f },
        { key: 'morphing-gift', label: 'Morphing Gift', iconKey: 'powerup-morphing-gift', assetPath: '/assets/power_trap/morphing_gift.png', glyph: 'M', color: 0x7b2cbf },
        { key: 'grinch-pause', label: 'Grinch Pause', iconKey: 'powerup-grinch-pause', assetPath: '/assets/power_trap/grinch_pause.png', glyph: 'Z', color: 0x5b2c83 },
        { key: 'reindeer-boost', label: 'Reindeer Boost', iconKey: 'powerup-reindeer-boost', assetPath: '/assets/power_trap/reindeer_boost.png', glyph: 'R', color: 0xb5651d }
    ];
    trapDefinitions = [
        { key: 'eggnog', label: 'Eggnog', iconKey: 'trap-eggnog', assetPath: '/assets/power_trap/eggnog.png', glyph: 'E', color: 0x8a5a24 },
        { key: 'ice-slip', label: 'Ice Slip', iconKey: 'trap-ice-slip', assetPath: '/assets/power_trap/ice_puddle.png', glyph: 'I', color: 0x4ea8de },
        { key: 'frost-freeze', label: 'Frost Freeze', iconKey: 'trap-frost-freeze', assetPath: '/assets/power_trap/frost_freeze.png', glyph: 'F', color: 0x6c9bd2 },
        { key: 'lump-of-coal', label: 'Lump of Coal', iconKey: 'trap-lump-of-coal', assetPath: '/assets/power_trap/coal_lump.png', glyph: 'C', color: 0x333333 }
    ];
    giftColors = ['red', 'blue', 'green', 'yellow'];
    giftShapes = {
        'rectangular-prism': 'rect',
        cube: 'cube',
        cylinder: 'cylinder',
        'heart-box': 'heart'
    };
    selectionTextures = {
        red: 'selection-color-red',
        blue: 'selection-color-blue',
        green: 'selection-color-green',
        yellow: 'selection-color-yellow',
        'rectangular-prism': 'selection-shape-rect',
        cube: 'selection-shape-cube',
        cylinder: 'selection-shape-cylinder',
        'heart-box': 'selection-shape-heart'
    };
    movementDirections = ['down', 'left', 'right', 'up'];

    constructor ()
    {
        super('Game');
    }

    init (data = {})
    {
        this.levelData = getLevelById(data.levelId ?? 1);
        this.levelIndex = levelCatalog.indexOf(this.levelData) + 1;
        const gridRows = this.levelData.grid?.rows;
        if (
            !Array.isArray(gridRows)
            || gridRows.length === 0
            || typeof gridRows[0] !== 'string'
            || gridRows[0].length === 0
            || !Number.isInteger(this.levelData.grid.tileSize)
            || this.levelData.grid.tileSize <= 0
        )
        {
            throw new Error(`${this.levelData.name} must define a non-empty grid and positive tile size.`);
        }

        const gridWidth = gridRows[0].length;
        if (!gridRows.every((row) => (
            typeof row === 'string'
            && row.length === gridWidth
            && /^[01]+$/.test(row)
        )))
        {
            throw new Error(`${this.levelData.name} grid rows must be rectangular strings of 0s and 1s.`);
        }

        if (
            !Array.isArray(this.levelData.availableGiftShapes)
            || this.levelData.availableGiftShapes.length === 0
            || this.levelData.availableGiftShapes.some((shape) => (
                !this.selectionTextures[shape] || !this.giftShapes[shape]
            ))
        )
        {
            throw new Error(`${this.levelData.name} must use supported gift shapes.`);
        }

        this.maze = this.levelData.grid.rows;
        this.tileSize = this.levelData.grid.tileSize;
        this.workshopData = this.levelData.workshop;
        this.houseDefinitions = this.levelData.houses;
        this.grinchData = this.levelData.grinch;
        this.levelRules = this.levelData.rules;
        this.levelScoring = this.levelData.scoring;
        this.levelAppearance = Object.fromEntries(
            Object.entries(this.levelData.appearance).map(([key, color]) =>
            {
                if (!/^#[0-9a-f]{6}$/i.test(color))
                {
                    throw new Error(`Invalid appearance color "${color}" in ${this.levelData.name}.`);
                }

                return [key, Number.parseInt(color.slice(1), 16)];
            })
        );
        this.workshopShapes = this.levelData.availableGiftShapes;
        const availablePowerupKeys = new Set(this.powerupDefinitions.map(({ key }) => key));
        const availableTrapKeys = new Set(this.trapDefinitions.map(({ key }) => key));
        if (
            !Array.isArray(this.levelRules.powerups.availableTypes)
            || this.levelRules.powerups.availableTypes.some((key) => !availablePowerupKeys.has(key))
            || !Array.isArray(this.grinchData.trapPlanting.availableTypes)
            || this.grinchData.trapPlanting.availableTypes.some((key) => !availableTrapKeys.has(key))
        )
        {
            throw new Error(`${this.levelData.name} references an unsupported powerup or trap type.`);
        }
        this.availablePowerups = this.powerupDefinitions.filter(({ key }) =>
            this.levelRules.powerups.availableTypes.includes(key));
        this.availableTraps = this.trapDefinitions.filter(({ key }) =>
            this.grinchData.trapPlanting.availableTypes.includes(key));

        if (this.availablePowerups.length === 0)
        {
            throw new Error(`${this.levelData.name} must enable at least one powerup type.`);
        }
        if (this.availableTraps.length === 0)
        {
            throw new Error(`${this.levelData.name} must enable at least one trap type.`);
        }
    }

    preload ()
    {
        this.load.image('workshop', '/assets/workshop.png');
        this.load.image('house-empty', '/assets/house_empty.png');
        this.load.image('house-full', '/assets/house_full.png');
        this.load.image('full-heart', '/assets/fullheart.png');
        this.load.image('empty-heart', '/assets/emptyheart.png');
        this.load.image('tutorial', '/assets/tutorial.png');

        for (const color of this.giftColors)
        {
            for (const shape of this.workshopShapes)
            {
                const assetName = this.giftShapes[shape];
                this.load.image(
                    `gift-${color}-${shape}`,
                    `/assets/gifts/${color}_${assetName}.png`
                );
            }
        }

        for (const value of [...this.workshopColors, ...this.workshopShapes])
        {
            const textureKey = this.selectionTextures[value];
            const filename = value === 'cube' || !(value in this.giftShapes)
                ? `${value}_select`
                : `select_${this.giftShapes[value]}`;
            this.load.image(textureKey, `/assets/selection/${filename}.png`);
        }

        for (const direction of this.movementDirections)
        {
            for (let frame = 1; frame <= 3; frame++)
            {
                this.load.image(
                    `santa-${direction}-${frame}`,
                    `/assets/santa_movement/santa_${direction}_${frame}.png`
                );
                this.load.image(
                    `grinch-${direction}-${frame}`,
                    `/assets/grinch_movement/grinch_${direction}_${frame}.png`
                );
            }
        }
        for (let frame = 1; frame <= 3; frame++)
        {
            this.load.image(
                `grinch-planting-${frame}`,
                `/assets/grinch_movement/grinch_planting_${frame}.png`
            );
        }

        for (const definition of [...this.powerupDefinitions, ...this.trapDefinitions])
        {
            if (definition.assetPath)
            {
                this.load.image(definition.iconKey, definition.assetPath);
            }
        }
    }

    createCharacterAnimations ()
    {
        const frameRate = 1000 / this.config.movementFrameDurationMs;
        for (const direction of this.movementDirections)
        {
            const santaKey = `santa-walk-${direction}`;
            if (!this.anims.exists(santaKey))
            {
                this.anims.create({
                    key: santaKey,
                    frames: [1, 2, 3].map((frame) => ({
                        key: `santa-${direction}-${frame}`
                    })),
                    frameRate,
                    repeat: -1
                });
            }

            const grinchKey = `grinch-walk-${direction}`;
            if (!this.anims.exists(grinchKey))
            {
                this.anims.create({
                    key: grinchKey,
                    frames: [1, 2, 3].map((frame) => ({
                        key: `grinch-${direction}-${frame}`
                    })),
                    frameRate,
                    repeat: -1
                });
            }
        }

        if (!this.anims.exists('grinch-planting'))
        {
            this.anims.create({
                key: 'grinch-planting',
                frames: [1, 2, 3].map((frame) => ({
                    key: `grinch-planting-${frame}`
                })),
                frameRate,
                repeat: -1
            });
        }
    }

    create ()
    {
        this.createCharacterAnimations();
        const tileSize = this.tileSize;
        const mazeWidth = this.maze[0].length * tileSize;
        const mazeHeight = this.maze.length * tileSize;
        const offsetX = (this.scale.width - mazeWidth) / 2;
        const offsetY = Math.max((this.scale.height - mazeHeight) / 2, 144);
        this.mazeOffsetX = offsetX;
        this.mazeOffsetY = offsetY;
        this.bag = [];
        this.bagCapacity = this.levelRules.bagCapacity.base;
        this.lives = this.levelRules.startingLives;
        this.timeRemainingMs = this.levelRules.durationSeconds * 1000;
        this.lastDisplayedTimeSeconds = this.levelRules.durationSeconds;
        this.powerups = [];
        this.traps = [];
        this.powerupSpawnRemainingMs = this.levelRules.powerups.spawnIntervalSeconds * 1000;
        this.grinchPauseCharges = 0;
        this.grinchPauseRemainingMs = 0;
        this.reindeerBoostRemainingMs = 0;
        this.eggnogRemainingMs = 0;
        this.eggnogElapsedMs = 0;
        this.eggnogVisualActive = false;
        this.frostFreezeRemainingMs = 0;
        this.grinchPlantCooldownMs = this.grinchData.trapPlanting.intervalSeconds * 1000;
        this.grinchPlantRemainingMs = 0;
        this.grinchPlantDurationMs = 0;
        this.trapPlantingIndicator = null;
        this.levelEnded = false;
        this.scoreSummary = null;
        this.cityBuildings = [];
        this.cityLights = [];
        this.panel = null;
        this.panelType = null;
        this.activeHouse = null;
        this.nearbyHouse = null;
        this.selectedWorkshopColor = this.workshopColors[0];
        this.selectedWorkshopShape = this.workshopShapes[0];
        this.santaDirection = 'down';
        this.grinchDirection = 'right';
        this.isWorkshopAnimating = false;
        this.isInsideWorkshop = false;
        this.isRespawning = false;
        this.isTutorialOpen = false;
        this.tutorialOverlay = null;
        this.workshopWall = null;

        this.createCityBackdrop();
        this.add.rectangle(
            offsetX + mazeWidth / 2,
            offsetY + mazeHeight / 2,
            mazeWidth,
            mazeHeight,
            this.levelAppearance.mazeBackground
        ).setDepth(-5);
        this.walls = this.physics.add.staticGroup();

        for (let row = 0; row < this.maze.length; row++)
        {
            for (let column = 0; column < this.maze[row].length; column++)
            {
                if (this.maze[row][column] === '1')
                {
                    const wall = this.add.rectangle(
                        offsetX + column * tileSize + tileSize / 2,
                        offsetY + row * tileSize + tileSize / 2,
                        tileSize,
                        tileSize,
                        0x2f6b4f
                    );
                    wall.setStrokeStyle(2, 0x1f4f39);
                    this.physics.add.existing(wall, true);
                    this.walls.add(wall);

                    if (row === this.workshopData.row && column === this.workshopData.column)
                    {
                        this.workshopWall = wall;
                    }
                }
            }
        }

        const workshopRow = this.workshopData.row;
        const workshopColumn = this.workshopData.column;
        const workshopX = offsetX + (workshopColumn + 0.5) * tileSize;
        const workshopY = offsetY + (workshopRow + 0.5) * tileSize;
        const workshopEntry = this.findStructureInteractionPoint(
            workshopRow,
            workshopColumn,
            tileSize,
            offsetX,
            offsetY
        );
        const workshopEntryX = workshopEntry.x;
        const workshopEntryY = workshopEntry.y;
        this.workshop = {
            x: workshopX,
            y: workshopY,
            entryX: workshopEntryX,
            entryY: workshopEntryY,
            wall: this.workshopWall
        };
        if (!this.workshop.wall)
        {
            throw new Error(
                `Workshop must be on a wall tile: row ${workshopRow}, column ${workshopColumn}`
            );
        }
        this.add.image(workshopX, workshopY, 'workshop').setDisplaySize(58, 50);
        this.workshop.doorstep = this.createDoorstep(
            workshopEntry,
            workshopX,
            workshopY,
            tileSize
        );
        this.workshop.marker = this.add.circle(workshopEntryX, workshopEntryY, 15, 0xfdf6e3, 0.9);
        this.workshop.marker.setStrokeStyle(2, 0x183a2d);

        const santaX = workshopEntryX;
        const santaY = workshopEntryY;
        this.santa = this.add.sprite(santaX, santaY, 'santa-down-1')
            .setDisplaySize(36, 50);
        this.santaBaseScaleX = this.santa.scaleX;
        this.santaBaseScaleY = this.santa.scaleY;
        this.physics.add.existing(this.santa);
        this.syncSantaCollisionBody();
        this.santa.body.updateFromGameObject();
        this.santa.body.setCollideWorldBounds(true);
        this.santa.body.setMaxVelocity(this.config.playerSpeed, this.config.playerSpeed);
        this.santa.body.setDrag(this.config.playerDrag, this.config.playerDrag);

        this.createGrinch(offsetX, offsetY, tileSize);

        this.physics.add.collider(this.santa, this.walls, undefined, (santa, wall) =>
        {
            return !this.isInsideWorkshop || wall !== this.workshop.wall;
        });

        this.houses = [];

        for (const houseData of this.houseDefinitions)
        {
            if (this.maze[houseData.row]?.[houseData.column] !== '1')
            {
                throw new Error(`House must be placed on a wall tile: row ${houseData.row}, column ${houseData.column}`);
            }

            const houseX = offsetX + houseData.column * tileSize + tileSize / 2;
            const houseY = offsetY + houseData.row * tileSize + tileSize / 2;
            const house = this.add.image(houseX, houseY, 'house-empty')
                .setDisplaySize(58, 50);
            house.houseData = houseData;
            house.filled = false;
            house.gift = null;
            house.interactionPoint = this.findStructureInteractionPoint(
                houseData.row,
                houseData.column,
                tileSize,
                offsetX,
                offsetY
            );
            house.doorstep = this.createDoorstep(
                house.interactionPoint,
                houseX,
                houseY,
                tileSize
            );
            const interactionMarker = this.add.circle(
                house.interactionPoint.x,
                house.interactionPoint.y,
                15,
                0xfdf6e3,
                0.9
            );
            interactionMarker.setStrokeStyle(2, 0x183a2d);
            interactionMarker.setDepth(this.santa.depth - 1);
            house.interactionMarker = interactionMarker;
            this.houses.push(house);
        }

        this.cursors = this.input.keyboard.createCursorKeys();
        this.wasd = this.input.keyboard.addKeys({
            up: 'W',
            down: 'S',
            left: 'A',
            right: 'D'
        });

        this.titleText = this.add.text(24, 20, `Santa Runner - ${this.levelData.name}`, {
            fontFamily: 'Arial',
            fontSize: '24px',
            color: '#183a2d'
        });
        this.instructionsText = this.add.text(24, 48, 'Move with WASD or Arrow Keys', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        });

        this.hudText = this.add.text(24, 76, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        });
        this.powerupHudText = this.add.text(24, 100, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        });
        this.activeStatusContainer = this.add.container(0, 0)
            .setDepth(60)
            .setExclusive(true);
        this.createLifeIcons();
        this.updateHud();
        this.interactionText = this.add.text(24, 122, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        });
        this.createHelpButton();
        this.updateDayNightCycle();

        this.input.keyboard.on('keydown-E', () =>
        {
            if (this.isTutorialOpen)
            {
                this.closeTutorial();
                return;
            }

            if (this.levelEnded || this.isWorkshopAnimating || this.isRespawning)
            {
                return;
            }

            if (this.panel)
            {
                this.closePanel();
                return;
            }

            if (this.isSantaOverlappingCircle(this.workshop.marker))
            {
                this.openWorkshopPanel();
                return;
            }

            this.interactWithNearbyHouse();
        });
        this.input.keyboard.on('keydown-X', () =>
        {
            if (!this.isTutorialOpen)
            {
                this.tryEarlyExit();
            }
        });
        this.input.keyboard.on('keydown-Z', () =>
        {
            if (!this.isTutorialOpen)
            {
                this.useGrinchPause();
            }
        });
        this.input.keyboard.on('keydown-ESC', () =>
        {
            if (this.isTutorialOpen)
            {
                this.closeTutorial();
                return;
            }

            if (this.panel)
            {
                this.closePanel();
            }
        });

        this.input.keyboard.on('keydown', (event) =>
        {
            if (this.isTutorialOpen)
            {
                return;
            }

            if (this.panelType === 'workshop')
            {
                const key = event.key.toLowerCase();

                if (/^[1-9]$/.test(event.key))
                {
                    this.removeWorkshopGift(Number(event.key) - 1);
                }
                else if (key === 't')
                {
                    this.workshopColorSelector(-1);
                }
                else if (key === 'y')
                {
                    this.workshopColorSelector(1);
                }
                else if (key === 'g')
                {
                    this.workshopShapeSelector(-1);
                }
                else if (key === 'h')
                {
                    this.workshopShapeSelector(1);
                }
                else if (key === 'b')
                {
                    this.addWorkshopGift(this.selectedWorkshopColor, this.selectedWorkshopShape);
                }
                else if (key === 'n')
                {
                    this.addRandomWorkshopGift();
                }
            }
            else if (this.panelType === 'house' && /^[1-9]$/.test(event.key))
            {
                this.deliverGift(Number(event.key) - 1);
            }
        });
    }

    updateHud ()
    {
        const filledHouseCount = this.houses.filter((house) => house.filled).length;
        const remainingSeconds = Math.ceil(this.timeRemainingMs / 1000);
        const timeText = `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}`;
        const passThreshold = this.houseDefinitions.length * this.levelScoring.passScorePerHouse;
        this.hudText.setText(
            `Houses: ${filledHouseCount}/${this.houseDefinitions.length} | Bag: ${this.bag.length}/${this.bagCapacity} | Time: ${timeText} | Level: ${this.levelIndex}/${levelCatalog.length} | Pass: ${passThreshold}`
        );
        this.updateLifeIcons();
        this.powerupHudText.setText(this.getPhaseSixHudText());
        this.updateActiveStatusIcons();
    }

    createLifeIcons ()
    {
        this.lifeIcons = [];
        const heartSize = 34;
        const heartSpacing = 42;
        const firstHeartY = this.scale.height / 2
            - ((this.levelRules.startingLives - 1) * heartSpacing) / 2;

        for (let index = 0; index < this.levelRules.startingLives; index++)
        {
            const heart = this.add.image(34, firstHeartY + index * heartSpacing, 'full-heart')
                .setDisplaySize(heartSize, heartSize)
                .setDepth(60);
            this.lifeIcons.push(heart);
        }
    }

    updateLifeIcons ()
    {
        this.lifeIcons.forEach((heart, index) =>
        {
            heart.setTexture(index < this.lives ? 'full-heart' : 'empty-heart');
        });
    }

    createHelpButton ()
    {
        const x = this.scale.width - 58;
        const y = this.scale.height - 30;
        this.helpButton = this.add.rectangle(x, y, 92, 40, 0x183a2d, 0.96)
            .setStrokeStyle(2, 0xfdf6e3)
            .setScrollFactor(0)
            .setDepth(130)
            .setInteractive({ useHandCursor: true });
        this.helpButton.on('pointerdown', () => this.openTutorial());
        this.helpButtonText = this.add.text(x, y, 'Help', {
            fontFamily: 'Arial',
            fontSize: '18px',
            color: '#fdf6e3'
        })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(131);
        this.helpButtonText.setInteractive({ useHandCursor: true });
        this.helpButtonText.on('pointerdown', () => this.openTutorial());
    }

    openTutorial ()
    {
        if (this.isTutorialOpen)
        {
            return;
        }

        this.isTutorialOpen = true;
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);
        this.physics.world.pause();
        this.santa.anims.pause();
        this.grinch.anims.pause();

        const width = this.scale.width;
        const height = this.scale.height;
        const tutorialSource = this.textures.get('tutorial').getSourceImage();
        const imageScale = Math.min(
            (width - 80) / tutorialSource.width,
            (height - 80) / tutorialSource.height
        );
        const tutorialImage = this.add.image(width / 2, height / 2, 'tutorial')
            .setScale(imageScale);
        const closeX = width / 2 + tutorialImage.displayWidth / 2 - 18;
        const closeY = height / 2 - tutorialImage.displayHeight / 2 + 18;
        const overlay = this.add.container(0, 0)
            .setDepth(150)
            .setScrollFactor(0);
        const backdrop = this.add.rectangle(
            width / 2,
            height / 2,
            width,
            height,
            0x000000,
            0.76
        ).setInteractive();
        const closeButton = this.add.rectangle(closeX, closeY, 36, 36, 0xa92b22)
            .setStrokeStyle(2, 0xfdf6e3)
            .setInteractive({ useHandCursor: true });
        const closeLabel = this.add.text(closeX, closeY, 'X', {
            fontFamily: 'Arial',
            fontSize: '22px',
            color: '#fdf6e3'
        }).setOrigin(0.5);
        closeButton.on('pointerdown', () => this.closeTutorial());
        closeLabel.setInteractive({ useHandCursor: true });
        closeLabel.on('pointerdown', () => this.closeTutorial());
        overlay.add([backdrop, tutorialImage, closeButton, closeLabel]);
        this.tutorialOverlay = overlay;
    }

    closeTutorial ()
    {
        if (!this.isTutorialOpen)
        {
            return;
        }

        this.tutorialOverlay.destroy(true);
        this.tutorialOverlay = null;
        this.isTutorialOpen = false;
        this.physics.world.resume();
        this.santa.anims.resume();
        this.grinch.anims.resume();
    }

    updateActiveStatusIcons ()
    {
        if (!this.activeStatusContainer)
        {
            return;
        }

        this.activeStatusContainer.removeAll(true);
        const statusItems = [];
        if (this.bagCapacity > this.levelRules.bagCapacity.base)
        {
            statusItems.push({
                definition: this.powerupDefinitions.find(({ key }) => key === 'bag-space'),
                value: `+${this.bagCapacity - this.levelRules.bagCapacity.base}`
            });
        }

        const pauseRemaining = Math.ceil(this.grinchPauseRemainingMs / 1000);
        if (this.grinchPauseCharges > 0 || pauseRemaining > 0)
        {
            statusItems.push({
                definition: this.powerupDefinitions.find(({ key }) => key === 'grinch-pause'),
                value: pauseRemaining > 0
                    ? `${this.grinchPauseCharges}/${pauseRemaining}s`
                    : `x${this.grinchPauseCharges}`
            });
        }

        const timedEffects = [
            [this.reindeerBoostRemainingMs, this.powerupDefinitions.find(({ key }) => key === 'reindeer-boost')],
            [this.eggnogRemainingMs, this.trapDefinitions.find(({ key }) => key === 'eggnog')],
            [this.frostFreezeRemainingMs, this.trapDefinitions.find(({ key }) => key === 'frost-freeze')]
        ];
        for (const [remainingMs, definition] of timedEffects)
        {
            if (remainingMs > 0)
            {
                statusItems.push({
                    definition,
                    value: `${Math.ceil(remainingMs / 1000)}s`
                });
            }
        }

        statusItems.forEach(({ definition, value }, index) =>
        {
            const x = this.scale.width - 8 - index * 88;
            const badge = this.add.container(x, 8).setExclusive(true);
            const background = this.add.rectangle(-40, 20, 80, 40, 0xfdf6e3, 0.94);
            background.setStrokeStyle(1, 0x183a2d);
            badge.add(background);
            badge.add(this.add.image(-61, 20, definition.iconKey).setDisplaySize(27, 27));
            badge.add(this.add.text(-5, 20, value, {
                fontFamily: 'Arial',
                fontSize: '13px',
                color: '#183a2d'
            }).setOrigin(1, 0.5));
            this.activeStatusContainer.add(badge);
        });
    }

    createIconVisual (x, y, definition, size = 30)
    {
        const icon = this.add.container(x, y).setExclusive(true);

        if (this.textures.exists(definition.iconKey))
        {
            icon.add(this.add.image(0, 0, definition.iconKey).setDisplaySize(size, size));
        }
        else
        {
            icon.add(this.add.circle(0, 0, size / 2, definition.color, 1)
                .setStrokeStyle(2, 0xfdf6e3));
            icon.add(this.add.text(0, 0, definition.glyph, {
                fontFamily: 'Arial',
                fontSize: `${Math.round(size * 0.34)}px`,
                color: '#ffffff'
            }).setOrigin(0.5));
        }

        return icon;
    }

    getPhaseSixHudText ()
    {
        const status = [`Pause [Z]: ${this.grinchPauseCharges}`];
        if (this.grinchPauseRemainingMs > 0)
        {
            status.push(`Grinches paused: ${Math.ceil(this.grinchPauseRemainingMs / 1000)}s`);
        }
        if (this.reindeerBoostRemainingMs > 0)
        {
            status.push(`Boost: ${Math.ceil(this.reindeerBoostRemainingMs / 1000)}s`);
        }
        if (this.eggnogRemainingMs > 0)
        {
            status.push(`Eggnog: ${Math.ceil(this.eggnogRemainingMs / 1000)}s`);
        }
        if (this.frostFreezeRemainingMs > 0)
        {
            status.push(`Freeze: ${Math.ceil(this.frostFreezeRemainingMs / 1000)}s`);
        }

        return status.join(' | ');
    }

    updatePhaseSixTimers (delta)
    {
        const previousHudText = this.getPhaseSixHudText();
        this.grinchPauseRemainingMs = Math.max(0, this.grinchPauseRemainingMs - delta);
        this.reindeerBoostRemainingMs = Math.max(0, this.reindeerBoostRemainingMs - delta);
        this.eggnogRemainingMs = Math.max(0, this.eggnogRemainingMs - delta);
        this.frostFreezeRemainingMs = Math.max(0, this.frostFreezeRemainingMs - delta);
        this.updateEggnogVisual(delta);

        const hudText = this.getPhaseSixHudText();
        if (hudText !== previousHudText)
        {
            this.powerupHudText.setText(hudText);
            this.updateActiveStatusIcons();
        }
    }

    useGrinchPause ()
    {
        if (this.levelEnded || this.grinchPauseCharges <= 0)
        {
            return;
        }

        this.grinchPauseCharges--;
        this.grinchPauseRemainingMs = this.levelRules.effects.grinchPauseSeconds * 1000;
        this.updateHud();
    }

    updatePowerups (delta)
    {
        this.powerupSpawnRemainingMs -= delta;
        while (this.powerupSpawnRemainingMs <= 0)
        {
            this.spawnRandomPowerup();
            this.powerupSpawnRemainingMs += this.levelRules.powerups.spawnIntervalSeconds * 1000;
        }

        for (let index = this.powerups.length - 1; index >= 0; index--)
        {
            const powerup = this.powerups[index];
            powerup.ageMs += delta;
            if (powerup.ageMs >= this.levelRules.powerups.despawnSeconds * 1000)
            {
                this.powerups.splice(index, 1);
                this.tweens.killTweensOf(powerup.visual);
                this.tweens.add({
                    targets: powerup.visual,
                    alpha: 0,
                    duration: 500,
                    onComplete: () => powerup.visual.destroy(true)
                });
                continue;
            }

            const distance = Math.hypot(
                this.santa.body.center.x - powerup.x,
                this.santa.body.center.y - powerup.y
            );
            if (distance <= this.getSantaCollisionRadius() + 15 && this.applyPowerup(powerup.definition))
            {
                this.powerups.splice(index, 1);
                this.tweens.killTweensOf(powerup.visual);
                powerup.visual.destroy(true);
            }
        }
    }

    spawnRandomPowerup ()
    {
        const tile = this.getRandomPowerupTile();
        const definition = this.availablePowerups[
            Math.floor(Math.random() * this.availablePowerups.length)
        ];
        const x = this.mazeOffsetX + (tile.column + 0.5) * this.tileSize;
        const y = this.mazeOffsetY + (tile.row + 0.5) * this.tileSize;
        const visual = this.createFloorPowerupVisual(x, y, definition);
        this.tweens.add({
            targets: visual,
            scaleX: 1.18,
            scaleY: 1.18,
            duration: 500,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
        this.powerups.push({
            x,
            y,
            ageMs: 0,
            definition,
            visual
        });
    }

    createFloorPowerupVisual (x, y, definition)
    {
        const glow = this.add.container(x, y).setExclusive(true);
        glow.add([
            this.add.circle(0, 0, 24, 0xffd166, 0.16),
            this.add.circle(0, 0, 17, 0xfff0a8, 0.24),
            this.createIconVisual(0, 0, definition, 30)
        ]);
        glow.setDepth(10);
        return glow;
    }

    getRandomPowerupTile ()
    {
        const candidates = [];
        for (let row = 0; row < this.maze.length; row++)
        {
            for (let column = 0; column < this.maze[row].length; column++)
            {
                if (
                    this.maze[row][column] !== '0'
                    || (row === this.workshopData.row && column === this.workshopData.column)
                    || this.houseDefinitions.some((house) =>
                        house.row === row && house.column === column)
                )
                {
                    continue;
                }

                const x = this.mazeOffsetX + (column + 0.5) * this.tileSize;
                const y = this.mazeOffsetY + (row + 0.5) * this.tileSize;
                if (this.powerups.some((powerup) => powerup.x === x && powerup.y === y))
                {
                    continue;
                }
                candidates.push({ row, column });
            }
        }

        if (candidates.length === 0)
        {
            throw new Error('No open maze tile is available for a powerup spawn.');
        }

        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    applyPowerup (definition)
    {
        if (definition.key === 'bag-space')
        {
            if (this.bagCapacity >= this.levelRules.bagCapacity.max)
            {
                return false;
            }
            this.bagCapacity++;
        }
        else if (definition.key === 'morphing-gift')
        {
            if (this.bag.length >= this.bagCapacity)
            {
                return false;
            }
            this.bag.push({ type: 'morphing-gift', iconKey: definition.iconKey });
            this.refreshBagDisplays();
        }
        else if (definition.key === 'grinch-pause')
        {
            this.grinchPauseCharges++;
        }
        else if (definition.key === 'reindeer-boost')
        {
            this.reindeerBoostRemainingMs = this.levelRules.effects.reindeerBoostSeconds * 1000;
        }
        else
        {
            throw new Error(`Unknown powerup type: ${definition.key}`);
        }

        this.playPickupAnimation(definition);
        this.showPhaseSixNotice(definition);
        this.updateHud();
        return true;
    }

    playPickupAnimation (definition)
    {
        const burst = this.add.container(this.santa.x, this.santa.y)
            .setDepth(90)
            .setExclusive(true);
        const ring = this.add.circle(0, 0, 16, definition.color, 0);
        ring.setStrokeStyle(3, definition.color, 1);
        burst.add([ring, this.createIconVisual(0, 0, definition, 22)]);
        burst.setScale(0.7);
        this.tweens.add({
            targets: burst,
            scaleX: 1.35,
            scaleY: 1.35,
            alpha: 0,
            duration: 400,
            ease: 'Quad.easeOut',
            onComplete: () => burst.destroy(true)
        });
    }

    refreshBagDisplays ()
    {
        this.updateHud();
        if (this.panelType === 'workshop')
        {
            this.refreshWorkshopBag();
        }
        else if (this.panelType === 'house' && this.activeHouse)
        {
            this.refreshHousePanel(this.activeHouse);
        }
    }

    discardCoalFromBag ()
    {
        const bagSizeBefore = this.bag.length;
        this.bag = this.bag.filter((gift) => gift.type !== 'coal');
        return this.bag.length !== bagSizeBefore;
    }

    createCityBackdrop ()
    {
        this.cameras.main.setBackgroundColor(this.levelAppearance.nightBackground);
        const buildingWidth = 44;
        const spacing = 58;
        const buildingCount = Math.ceil(this.scale.width / spacing);

        for (let index = 0; index < buildingCount; index++)
        {
            const x = spacing * index + spacing / 2;
            const height = 36 + (index * 29 % 58);
            const building = this.add.rectangle(
                x,
                this.scale.height - height / 2,
                buildingWidth,
                height,
                this.levelAppearance.nightCity
            ).setDepth(-10);
            this.cityBuildings.push(building);

            const windowRows = Math.max(1, Math.floor((height - 10) / 14));
            for (let row = 0; row < windowRows; row++)
            {
                for (let column = 0; column < 2; column++)
                {
                    const light = this.add.rectangle(
                        x - 9 + column * 18,
                        this.scale.height - height + 10 + row * 14,
                        5,
                        7,
                        this.levelAppearance.cityLight
                    ).setDepth(-9);
                    this.cityLights.push({
                        light,
                        turnOffProgress: 0.5 + Math.random() * 0.4
                    });
                }
            }
        }
    }

    updateDayNightCycle ()
    {
        const durationMs = this.levelRules.durationSeconds * 1000;
        const progress = Math.max(0, Math.min(1, 1 - this.timeRemainingMs / durationMs));
        this.cameras.main.setBackgroundColor(
            this.interpolateColor(
                this.levelAppearance.nightBackground,
                this.levelAppearance.dayBackground,
                progress
            )
        );

        const cityColor = this.interpolateColor(
            this.levelAppearance.nightCity,
            this.levelAppearance.dayCity,
            progress
        );
        for (const building of this.cityBuildings)
        {
            building.setFillStyle(cityColor);
        }
        for (const { light, turnOffProgress } of this.cityLights)
        {
            light.setVisible(
                progress <= 0.75 || (progress < 0.9 && progress < turnOffProgress)
            );
        }

        const textColor = this.colorToCss(this.interpolateColor(0xfdf6e3, 0x183a2d, progress));
        this.titleText.setColor(textColor);
        this.instructionsText.setColor(textColor);
        this.hudText.setColor(textColor);
        this.powerupHudText.setColor(textColor);
        this.interactionText.setColor(textColor);
    }

    colorToCss (color)
    {
        return `#${color.toString(16).padStart(6, '0')}`;
    }

    interpolateColor (startColor, endColor, progress)
    {
        const red = Math.round(((startColor >> 16) & 0xff) * (1 - progress) + ((endColor >> 16) & 0xff) * progress);
        const green = Math.round(((startColor >> 8) & 0xff) * (1 - progress) + ((endColor >> 8) & 0xff) * progress);
        const blue = Math.round((startColor & 0xff) * (1 - progress) + (endColor & 0xff) * progress);
        return (red << 16) | (green << 8) | blue;
    }

    updateLevelTimer (delta)
    {
        this.timeRemainingMs = Math.max(0, this.timeRemainingMs - delta);
        const remainingSeconds = Math.ceil(this.timeRemainingMs / 1000);

        if (remainingSeconds !== this.lastDisplayedTimeSeconds)
        {
            this.lastDisplayedTimeSeconds = remainingSeconds;
            this.updateHud();
        }

        this.updateDayNightCycle();

        if (this.timeRemainingMs === 0)
        {
            this.completeLevel('timeout');
        }
    }

    tryEarlyExit ()
    {
        if (this.levelEnded || this.isWorkshopAnimating || this.isRespawning)
        {
            return;
        }

        const atWorkshop = this.isInsideWorkshop
            || this.isSantaOverlappingCircle(this.workshop.marker);
        const allHousesFilled = this.houses.every((house) => house.filled);

        if (atWorkshop && allHousesFilled)
        {
            this.completeLevel('early');
        }
    }

    createGrinch (offsetX, offsetY, tileSize)
    {
        this.grinchPatrolPoints = this.grinchData.patrolRoute.map(({ row, column }) =>
        {
            if (this.maze[row]?.[column] !== '0')
            {
                throw new Error(`Grinch patrol waypoint must be an open maze tile: row ${row}, column ${column}`);
            }

            return {
                x: offsetX + column * tileSize + tileSize / 2,
                y: offsetY + row * tileSize + tileSize / 2
            };
        });

        const startPoint = this.grinchPatrolPoints[0];
        this.grinch = this.add.sprite(startPoint.x, startPoint.y, 'grinch-right-1')
            .setDisplaySize(36, 48);
        this.grinchWaypointIndex = 1;
    }

    updateGrinch (delta = 0)
    {
        if (this.grinchPauseRemainingMs > 0)
        {
            this.grinch.anims.stop();
            return;
        }

        if (this.grinchPlantRemainingMs > 0)
        {
            this.grinch.anims.play('grinch-planting', true);
            this.grinch.setDisplaySize(36, 48);
            this.grinchPlantRemainingMs = Math.max(0, this.grinchPlantRemainingMs - delta);
            this.updateTrapPlantingIndicator();
            if (this.grinchPlantRemainingMs === 0)
            {
                this.finishTrapPlanting();
            }
            this.checkGrinchCollision();
            return;
        }

        this.grinchPlantCooldownMs -= delta;
        if (this.grinchPlantCooldownMs <= 0)
        {
            this.beginTrapPlanting();
            return;
        }

        const target = this.grinchPatrolPoints[this.grinchWaypointIndex];
        const differenceX = target.x - this.grinch.x;
        const differenceY = target.y - this.grinch.y;
        const distance = Math.hypot(differenceX, differenceY);
        const grinchSpeed = this.grinchData.speed
            * (this.reindeerBoostRemainingMs > 0 ? 0.8 : 1);
        const distanceToMove = grinchSpeed * delta / 1000;

        if (Math.abs(differenceX) > Math.abs(differenceY))
        {
            this.grinchDirection = differenceX < 0 ? 'left' : 'right';
        }
        else if (differenceY !== 0)
        {
            this.grinchDirection = differenceY < 0 ? 'up' : 'down';
        }
        this.grinch.anims.play(`grinch-walk-${this.grinchDirection}`, true);
        this.grinch.setDisplaySize(36, 48);

        if (distance <= distanceToMove)
        {
            this.grinch.setPosition(target.x, target.y);
            this.grinchWaypointIndex = (this.grinchWaypointIndex + 1) % this.grinchPatrolPoints.length;
        }
        else if (distance > 0)
        {
            this.grinch.setPosition(
                this.grinch.x + differenceX / distance * distanceToMove,
                this.grinch.y + differenceY / distance * distanceToMove
            );
        }

        this.checkGrinchCollision();
    }

    checkGrinchCollision ()
    {
        if (
            !this.isSantaProtectedAtWorkshop()
            && !this.isRespawning
            && Math.hypot(this.grinch.x - this.santa.x, this.grinch.y - this.santa.y)
                <= this.grinchData.collisionRadius + this.getSantaCollisionRadius()
        )
        {
            this.handleGrinchCollision();
        }
    }

    isSantaProtectedAtWorkshop ()
    {
        return this.isInsideWorkshop
            || this.isWorkshopAnimating
            || this.isSantaOverlappingCircle(this.workshop.marker);
    }

    beginTrapPlanting ()
    {
        const minSeconds = this.grinchData.trapPlanting.durationSeconds.min;
        const maxSeconds = this.grinchData.trapPlanting.durationSeconds.max;
        const plantSeconds = Math.floor(Math.random() * (maxSeconds - minSeconds + 1)) + minSeconds;
        this.grinchPlantDurationMs = plantSeconds * 1000;
        this.grinchPlantRemainingMs = this.grinchPlantDurationMs;
        this.grinch.anims.play('grinch-planting', true);
        this.grinch.setDisplaySize(36, 48);
        this.trapPlantingIndicator = this.add.graphics().setDepth(20);
        this.updateTrapPlantingIndicator();
    }

    updateTrapPlantingIndicator ()
    {
        if (!this.trapPlantingIndicator)
        {
            return;
        }

        const progress = 1 - this.grinchPlantRemainingMs / this.grinchPlantDurationMs;
        const indicator = this.trapPlantingIndicator;
        indicator.clear();
        indicator.lineStyle(2, 0xfdf6e3, 0.8);
        indicator.strokeCircle(this.grinch.x, this.grinch.y, 19);
        indicator.lineStyle(4, 0xffd166, 1);
        indicator.beginPath();
        indicator.arc(
            this.grinch.x,
            this.grinch.y,
            19,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * progress
        );
        indicator.strokePath();
    }

    finishTrapPlanting ()
    {
        if (this.trapPlantingIndicator)
        {
            this.trapPlantingIndicator.destroy();
            this.trapPlantingIndicator = null;
        }

        const definition = this.availableTraps[
            Math.floor(Math.random() * this.availableTraps.length)
        ];
        this.traps.push({
            x: this.grinch.x,
            y: this.grinch.y,
            definition
        });
        this.grinch.anims.play(`grinch-walk-${this.grinchDirection}`, true);
        this.grinch.setDisplaySize(36, 48);
        this.grinchPlantCooldownMs = this.grinchData.trapPlanting.intervalSeconds * 1000;
        this.grinchPlantDurationMs = 0;
    }

    updateTraps ()
    {
        if (this.isInsideWorkshop || this.isWorkshopAnimating || this.isRespawning)
        {
            return;
        }

        for (let index = this.traps.length - 1; index >= 0; index--)
        {
            const trap = this.traps[index];
            const distance = Math.hypot(
                this.santa.body.center.x - trap.x,
                this.santa.body.center.y - trap.y
            );
            if (distance <= this.getSantaCollisionRadius() + 10)
            {
                this.traps.splice(index, 1);
                this.triggerTrap(trap.definition);
            }
        }
    }

    triggerTrap (definition)
    {
        if (definition.key === 'eggnog')
        {
            this.eggnogRemainingMs = this.levelRules.effects.eggnogSeconds * 1000;
            this.eggnogElapsedMs = 0;
            this.activateEggnogVisual();
        }
        else if (definition.key === 'ice-slip')
        {
            this.bag.length = 0;
            this.refreshBagDisplays();
        }
        else if (definition.key === 'frost-freeze')
        {
            this.frostFreezeRemainingMs = this.levelRules.effects.frostFreezeSeconds * 1000;
            this.santa.body.setAcceleration(0, 0);
            this.santa.body.setVelocity(0, 0);
        }
        else if (definition.key === 'lump-of-coal')
        {
            const coal = { type: 'coal', iconKey: definition.iconKey };
            if (this.bag.length < this.bagCapacity)
            {
                this.bag.push(coal);
            }
            else if (this.bag.length > 0)
            {
                const replacementIndex = Math.floor(Math.random() * this.bag.length);
                this.bag[replacementIndex] = coal;
            }
            this.refreshBagDisplays();
        }

        this.playPickupAnimation(definition);
        this.showPhaseSixNotice(definition);
        this.updateHud();
    }

    activateEggnogVisual ()
    {
        this.eggnogVisualActive = true;
        const filters = this.cameras.main.filters && this.cameras.main.filters.internal;
        if (filters && typeof filters.addBarrel === 'function')
        {
            if (!this.eggnogFilter)
            {
                this.eggnogFilter = filters.addBarrel(1);
            }
            this.eggnogFilter.setActive(true);
            return;
        }

        this.eggnogFilter = null;
    }

    updateEggnogVisual (delta)
    {
        if (this.eggnogRemainingMs <= 0)
        {
            if (!this.eggnogVisualActive)
            {
                return;
            }
            if (this.eggnogFilter)
            {
                this.eggnogFilter.amount = 1;
                this.eggnogFilter.setActive(false);
            }
            if (this.cameras.main.rotation !== 0)
            {
                this.cameras.main.setRotation(0);
            }
            this.eggnogVisualActive = false;
            return;
        }

        this.eggnogElapsedMs += delta;
        const wobble = Math.sin(this.eggnogElapsedMs / 90) * 0.04;
        if (this.eggnogFilter)
        {
            this.eggnogFilter.amount = 1 + wobble;
        }
        else
        {
            this.cameras.main.setRotation(wobble * 0.08);
        }
    }

    showPhaseSixNotice (definition)
    {
        if (this.phaseSixNotice)
        {
            this.tweens.killTweensOf(this.phaseSixNotice);
            this.phaseSixNotice.destroy(true);
        }

        const notice = this.add.container(this.scale.width / 2, this.scale.height - 34)
            .setDepth(120);
        const background = this.add.rectangle(0, 0, 280, 42, 0xfdf6e3, 0.96);
        background.setStrokeStyle(2, 0x183a2d);
        notice.add(background);
        notice.add(this.createIconVisual(-112, 0, definition, 30));
        notice.add(this.add.text(
            -88,
            0,
            definition.label,
            {
                fontFamily: 'Arial',
                fontSize: '16px',
                color: '#183a2d'
            }
        ).setOrigin(0, 0.5));
        this.phaseSixNotice = notice;
        this.tweens.add({
            targets: notice,
            alpha: 0,
            delay: 1500,
            duration: 500,
            onComplete: () =>
            {
                notice.destroy(true);
                if (this.phaseSixNotice === notice)
                {
                    this.phaseSixNotice = null;
                }
            }
        });
    }

    handleGrinchCollision ()
    {
        if (this.isSantaProtectedAtWorkshop())
        {
            return;
        }

        if (this.panelType === 'house')
        {
            this.closePanel();
        }

        this.lives--;
        this.updateHud();

        this.isRespawning = true;
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);
        this.santa.body.enable = false;
        this.nearbyHouse = null;

        this.tweens.add({
            targets: this.santa,
            alpha: 0.25,
            duration: this.config.grinchCaughtFlashDuration / 4,
            yoyo: true,
            repeat: 1,
            onComplete: () =>
            {
                this.tweens.add({
                    targets: this.santa,
                    alpha: 0,
                    duration: this.config.grinchRespawnFadeDuration,
                    onComplete: () =>
                    {
                        if (this.lives <= 0)
                        {
                            this.completeLevel('lives');
                            return;
                        }

                        this.santa.setScale(this.santaBaseScaleX, this.santaBaseScaleY);
                        this.santa.body.reset(this.workshop.entryX, this.workshop.entryY);

                        this.tweens.add({
                            targets: this.santa,
                            alpha: 1,
                            duration: this.config.grinchRespawnFadeDuration,
                            onComplete: () =>
                            {
                                this.santa.setAlpha(1);
                                this.santa.body.enable = true;
                                this.isRespawning = false;
                            }
                        });
                    }
                });
            }
        });
    }

    findStructureInteractionPoint (row, column, tileSize, offsetX, offsetY)
    {
        const neighbors = [
            [row - 1, column],
            [row + 1, column],
            [row, column - 1],
            [row, column + 1]
        ];
        const interactionPoints = [];

        for (const [neighborRow, neighborColumn] of neighbors)
        {
            if (
                this.maze[neighborRow]
                && this.maze[neighborRow][neighborColumn] === '0'
            )
            {
                interactionPoints.push({
                    x: offsetX + neighborColumn * tileSize + tileSize / 2,
                    y: offsetY + neighborRow * tileSize + tileSize / 2
                });
            }
        }

        if (interactionPoints.length === 0)
        {
            throw new Error(`Maze structure has no adjacent open tile: row ${row}, column ${column}`);
        }

        return interactionPoints[Math.floor(Math.random() * interactionPoints.length)];
    }

    createDoorstep (interactionPoint, destinationX, destinationY, tileSize)
    {
        const directionX = Math.sign(destinationX - interactionPoint.x);
        const directionY = Math.sign(destinationY - interactionPoint.y);
        const doorstep = this.add.rectangle(
            interactionPoint.x + directionX * (tileSize / 2),
            interactionPoint.y + directionY * (tileSize / 2),
            directionX === 0 ? 30 : 10,
            directionY === 0 ? 30 : 10,
            0xe7c78c
        );
        doorstep.setStrokeStyle(2, 0x6f4e37);
        return doorstep;
    }

    giftMatchesHouse (gift, spec)
    {
        return this.getMatchingHouseCriteriaCount(gift, spec)
            === this.getHouseCriteriaCount(spec);
    }

    getHouseCriteriaCount (spec)
    {
        return Number(spec.color !== undefined) + Number(spec.shape !== undefined);
    }

    getMatchingHouseCriteriaCount (gift, spec)
    {
        if (gift.type === 'morphing-gift')
        {
            return this.getHouseCriteriaCount(spec);
        }

        let matches = 0;
        const colorMatches = Array.isArray(spec.color)
            ? spec.color.includes(gift.color)
            : gift.color === spec.color;
        if (spec.color !== undefined && colorMatches)
        {
            matches++;
        }
        if (spec.shape !== undefined && gift.shape === spec.shape)
        {
            matches++;
        }
        return matches;
    }

    calculateLevelScore (secondsEarly)
    {
        let totalScore = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let unfilledCount = 0;
        let timeBonusTotal = 0;
        const breakdown = this.houses.map((house, index) =>
        {
            if (!house.filled || !house.gift)
            {
                unfilledCount++;
                return {
                    houseNumber: index + 1,
                    status: 'unfilled',
                    score: 0
                };
            }

            const requiredCriteria = this.getHouseCriteriaCount(house.houseData.spec);
            const matchedCriteria = this.getMatchingHouseCriteriaCount(
                house.gift,
                house.houseData.spec
            );
            if (matchedCriteria === requiredCriteria)
            {
                correctCount++;
                const timeBonus = Math.floor(
                    secondsEarly / this.levelScoring.timeBonusStepSeconds
                ) * this.levelScoring.timeBonusStepScore;
                timeBonusTotal += timeBonus;
                const score = this.levelScoring.correctGiftScore + timeBonus;
                totalScore += score;
                return {
                    houseNumber: index + 1,
                    status: 'correct',
                    baseScore: this.levelScoring.correctGiftScore,
                    timeBonus,
                    score
                };
            }

            wrongCount++;
            const randomRoll = Math.floor(
                Math.random() * (
                    this.levelScoring.wrongGiftRoll.max
                    - this.levelScoring.wrongGiftRoll.min
                    + 1
                )
            ) + this.levelScoring.wrongGiftRoll.min;
            const matchingBonus = matchedCriteria * this.levelScoring.matchingCriterionBonus;
            const score = randomRoll + matchingBonus;
            totalScore += score;
            return {
                houseNumber: index + 1,
                status: 'wrong',
                randomRoll,
                matchedCriteria,
                matchingBonus,
                score
            };
        });
        const passThreshold = this.houses.length * this.levelScoring.passScorePerHouse;

        return {
            totalScore,
            passThreshold,
            passed: totalScore >= passThreshold,
            correctCount,
            wrongCount,
            unfilledCount,
            timeBonusTotal,
            breakdown
        };
    }

    completeLevel (reason)
    {
        if (this.levelEnded)
        {
            return;
        }

        this.levelEnded = true;
        this.eggnogRemainingMs = 0;
        this.updateEggnogVisual(0);
        if (this.trapPlantingIndicator)
        {
            this.trapPlantingIndicator.destroy();
            this.trapPlantingIndicator = null;
        }
        this.levelEndReason = reason;
        this.isRespawning = false;
        this.tweens.killTweensOf(this.santa);
        this.santa.setAlpha(1);
        this.santa.setVisible(false);
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);
        this.santa.body.enable = false;
        this.interactionText.setText('');

        if (this.panel)
        {
            this.panel.destroy(true);
            this.panel = null;
            this.panelType = null;
            this.activeHouse = null;
        }

        this.scoreSummary = reason === 'lives'
            ? null
            : this.calculateLevelScore(
                reason === 'early' ? Math.floor(this.timeRemainingMs / 1000) : 0
            );
        this.showLevelResult();
    }

    showLevelResult ()
    {
        const passed = this.scoreSummary && this.scoreSummary.passed;
        const resultPanel = this.add.container(this.scale.width / 2, this.scale.height / 2)
            .setDepth(200);
        const overlay = this.add.rectangle(
            0,
            0,
            this.scale.width,
            this.scale.height,
            this.levelAppearance.nightBackground,
            0.82
        );
        const card = this.add.rectangle(0, 0, 760, 600, 0xfdf6e3, 1);
        card.setStrokeStyle(4, 0x183a2d);
        resultPanel.add([overlay, card]);

        const titleText = this.levelEndReason === 'lives'
            ? `${this.levelData.name} Failed - Out of lives`
            : passed ? `${this.levelData.name} Passed!` : `${this.levelData.name} Failed`;
        resultPanel.add(this.add.text(0, -270, titleText, {
            fontFamily: 'Arial',
            fontSize: '28px',
            color: passed ? '#2f6b4f' : '#9b2226'
        }).setOrigin(0.5));

        if (this.scoreSummary)
        {
            resultPanel.add(this.add.text(
                0,
                -225,
                `Score: ${this.scoreSummary.totalScore} candy canes (Pass: ${this.scoreSummary.passThreshold})`,
                {
                    fontFamily: 'Arial',
                    fontSize: '20px',
                    color: '#183a2d'
                }
            ).setOrigin(0.5));
            resultPanel.add(this.add.text(
                0,
                -190,
                `Correct: ${this.scoreSummary.correctCount} | Wrong: ${this.scoreSummary.wrongCount} | Unfilled: ${this.scoreSummary.unfilledCount} | Time bonus: ${this.scoreSummary.timeBonusTotal}`,
                {
                    fontFamily: 'Arial',
                    fontSize: '16px',
                    color: '#183a2d'
                }
            ).setOrigin(0.5));

            this.scoreSummary.breakdown.forEach((result, index) =>
            {
                resultPanel.add(this.add.text(
                    -320,
                    -145 + index * 25,
                    this.getScoreBreakdownText(result),
                    {
                        fontFamily: 'Arial',
                        fontSize: '16px',
                        color: '#183a2d'
                    }
                ));
            });
        }
        else
        {
            resultPanel.add(this.add.text(
                0,
                -205,
                `Santa lost all ${this.levelRules.startingLives} lives. Retry the level to try again.`,
                {
                    fontFamily: 'Arial',
                    fontSize: '18px',
                    color: '#183a2d'
                }
            ).setOrigin(0.5));
        }

        const retryButton = this.add.text(
            0,
            245,
            passed ? `Replay ${this.levelData.name}` : `Retry ${this.levelData.name}`,
            {
                fontFamily: 'Arial',
                fontSize: '20px',
                color: '#ffffff',
                backgroundColor: '#2f6b4f',
                padding: { x: 22, y: 12 }
            }
        ).setOrigin(0.5);
        retryButton.setInteractive({ useHandCursor: true });
        retryButton.on('pointerdown', () =>
        {
            this.scene.restart({ levelId: this.levelData.id });
        });
        resultPanel.add(retryButton);
    }

    getScoreBreakdownText (result)
    {
        if (result.status === 'unfilled')
        {
            return `House ${result.houseNumber}: unfilled = 0`;
        }
        if (result.status === 'correct')
        {
            return `House ${result.houseNumber}: correct ${result.baseScore} + ${result.timeBonus} time = ${result.score}`;
        }
        return `House ${result.houseNumber}: wrong roll ${result.randomRoll} + ${result.matchingBonus} match = ${result.score}`;
    }

    interactWithNearbyHouse ()
    {
        const house = this.getHouseOverlappingSanta();
        if (!house)
        {
            return;
        }

        this.openHousePanel(house);
    }

    getHouseOverlappingSanta ()
    {
        for (const house of this.houses)
        {
            if (this.isSantaOverlappingCircle(house.interactionMarker))
            {
                return house;
            }
        }

        return null;
    }

    isSantaOverlappingCircle (circle)
    {
        const dx = this.santa.body.center.x - circle.x;
        const dy = this.santa.body.center.y - circle.y;
        const collisionRadius = this.santa.body.halfWidth + circle.radius;

        return dx * dx + dy * dy <= collisionRadius * collisionRadius;
    }

    openHousePanel (house)
    {
        this.panelType = 'house';
        this.activeHouse = house;
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);

        const panelWidth = 620;
        const panelHeight = 430;
        const panelX = this.scale.width / 2;
        const panelY = this.scale.height / 2;

        this.panel = this.add.container(panelX, panelY)
            .setDepth(100)
            .setExclusive(true);
        const background = this.add.rectangle(0, 0, panelWidth, panelHeight, 0xfdf6e3, 0.98);
        background.setStrokeStyle(4, 0x183a2d);
        this.panel.add(background);

        const title = this.add.text(-panelWidth / 2 + 24, -panelHeight / 2 + 18,
            'House wants:', {
                fontFamily: 'Arial',
                fontSize: '22px',
                color: '#183a2d'
            });
        this.panel.add(title);
        this.addHouseRequestVisuals(house);

        const closeText = this.add.text(panelWidth / 2 - 70, -panelHeight / 2 + 18, 'Close [E]', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#9b2226'
        });
        closeText.setInteractive({ useHandCursor: true });
        closeText.on('pointerdown', () => this.closePanel());
        this.panel.add(closeText);

        this.houseSlotText = this.add.text(-panelWidth / 2 + 24, -panelHeight / 2 + 94, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        });
        this.panel.add(this.houseSlotText);
        this.houseSlotImage = this.add.image(panelWidth / 2 - 54, -panelHeight / 2 + 101, 'gift-red-rect')
            .setDisplaySize(40, 40)
            .setVisible(false);
        this.panel.add(this.houseSlotImage);

        this.panelStatus = this.add.text(-panelWidth / 2 + 24, -panelHeight / 2 + 121, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#7b2d26'
        });
        this.panel.add(this.panelStatus);

        this.panelGiftRows = [];
        this.refreshHousePanel(house);
    }

    addHouseRequestVisuals (house)
    {
        const { spec } = house.houseData;
        const requests = [];
        if (spec.color !== undefined && spec.shape !== undefined)
        {
            const colors = Array.isArray(spec.color) ? spec.color : [spec.color];
            requests.push(...colors.map((color) => this.getGiftTextureKey({
                color,
                shape: spec.shape
            })));
        }
        else if (spec.color !== undefined)
        {
            const colors = Array.isArray(spec.color) ? spec.color : [spec.color];
            requests.push(...colors.map((color) => this.selectionTextures[color]));
        }
        else if (spec.shape !== undefined)
        {
            requests.push(this.selectionTextures[spec.shape]);
        }

        const spacing = 42;
        const startX = -((requests.length - 1) * spacing) / 2;
        this.houseRequestVisuals = requests.map((textureKey, index) =>
        {
            const visual = this.add.image(startX + index * spacing, -150, textureKey)
                .setDisplaySize(34, 34);
            this.panel.add(visual);
            return visual;
        });
    }

    openWorkshopPanel ()
    {
        if (this.panel || this.isWorkshopAnimating || this.isInsideWorkshop)
        {
            return;
        }

        this.isWorkshopAnimating = true;
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);
        this.santa.body.enable = false;

        this.tweens.add({
            targets: this.santa,
            x: this.workshop.x,
            y: this.workshop.y,
            scaleX: this.santaBaseScaleX * 0.1,
            scaleY: this.santaBaseScaleY * 0.1,
            duration: this.config.workshopAnimationDuration,
            ease: 'Sine.easeInOut',
            onComplete: () =>
            {
                this.isWorkshopAnimating = false;
                this.isInsideWorkshop = true;
                this.santa.body.updateFromGameObject();
                this.santa.body.enable = true;
                const discardedCoal = this.discardCoalFromBag();
                if (discardedCoal)
                {
                    this.updateHud();
                }
                this.showWorkshopPanel();
                if (discardedCoal)
                {
                    this.workshopStatusText.setText('The Workshop discarded the lump of coal.');
                }
            }
        });
    }

    showWorkshopPanel ()
    {
        this.panelType = 'workshop';
        this.activeHouse = null;

        const panelWidth = 720;
        const panelHeight = 600;
        this.panel = this.add.container(this.scale.width / 2, this.scale.height / 2)
            .setDepth(100)
            .setExclusive(true);

        const background = this.add.rectangle(0, 0, panelWidth, panelHeight, 0xfdf6e3, 0.98);
        background.setStrokeStyle(4, 0x183a2d);
        this.panel.add(background);

        const title = this.add.text(-panelWidth / 2 + 24, -panelHeight / 2 + 22, 'Santa Workshop - Fill your bag', {
            fontFamily: 'Arial',
            fontSize: '24px',
            color: '#183a2d'
        });
        this.panel.add(title);

        const closeText = this.add.text(panelWidth / 2 - 90, -panelHeight / 2 + 24, 'Close [E]', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#9b2226'
        });
        closeText.setInteractive({ useHandCursor: true });
        closeText.on('pointerdown', () => this.closePanel());
        this.panel.add(closeText);

        this.workshopColorSelector = this.createWorkshopSelector(
            'Color',
            this.workshopColors,
            -210,
            this.selectedWorkshopColor,
            (color) => { this.selectedWorkshopColor = color; }
        );
        this.workshopShapeSelector = this.createWorkshopSelector(
            'Shape',
            this.workshopShapes,
            -155,
            this.selectedWorkshopShape,
            (shape) => { this.selectedWorkshopShape = shape; }
        );

        this.workshopAddButton = this.add.text(-110, -80, 'Add gift [B]', {
            fontFamily: 'Arial',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#2f6b4f',
            padding: { x: 16, y: 9 }
        }).setOrigin(0.5);
        this.workshopAddButton.setInteractive({ useHandCursor: true });
        this.workshopAddButton.on('pointerdown', () =>
        {
            this.addWorkshopGift(this.selectedWorkshopColor, this.selectedWorkshopShape);
        });
        this.panel.add(this.workshopAddButton);

        this.workshopRandomButton = this.add.text(110, -80, 'Random Gift [N]', {
            fontFamily: 'Arial',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#8a5a24',
            padding: { x: 16, y: 9 }
        }).setOrigin(0.5);
        this.workshopRandomButton.setInteractive({ useHandCursor: true });
        this.workshopRandomButton.on('pointerdown', () => this.addRandomWorkshopGift());
        this.panel.add(this.workshopRandomButton);

        this.workshopStatusText = this.add.text(-panelWidth / 2 + 24, -40, '', {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#7b2d26'
        });
        this.panel.add(this.workshopStatusText);

        this.workshopBagTitle = this.add.text(-panelWidth / 2 + 24, -3, '', {
            fontFamily: 'Arial',
            fontSize: '18px',
            color: '#183a2d'
        });
        this.panel.add(this.workshopBagTitle);
        this.workshopBagRows = [];
        this.refreshWorkshopBag();
        const exitHint = this.add.text(
            0,
            250,
            'Press X to exit when all houses are filled',
            {
                fontFamily: 'Arial',
                fontSize: '16px',
                color: '#183a2d'
            }
        ).setOrigin(0.5);
        this.panel.add(exitHint);
    }

    createWorkshopSelector (label, choices, y, selectedValue, onChange)
    {
        let selectedIndex = Math.max(0, choices.indexOf(selectedValue));
        const hotkeys = label === 'Color' ? 'T/Y' : 'G/H';
        const labelText = this.add.text(-260, y, `${label}:`, {
            fontFamily: 'Arial',
            fontSize: '19px',
            color: '#183a2d'
        }).setOrigin(0.5);
        const previewImage = this.add.image(
            -135,
            y,
            this.selectionTextures[selectedValue]
        ).setDisplaySize(36, 36);
        const previousButton = this.add.text(-35, y, '<', {
            fontFamily: 'Arial',
            fontSize: '19px',
            color: '#ffffff',
            backgroundColor: '#2f6b4f',
            padding: { x: 12, y: 4 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        const nextButton = this.add.text(15, y, '>', {
            fontFamily: 'Arial',
            fontSize: '19px',
            color: '#ffffff',
            backgroundColor: '#2f6b4f',
            padding: { x: 12, y: 4 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        const hotkeyText = this.add.text(95, y, hotkeys, {
            fontFamily: 'Arial',
            fontSize: '16px',
            color: '#183a2d'
        }).setOrigin(0.5);

        const setSelection = (step) =>
        {
            selectedIndex = (selectedIndex + step + choices.length) % choices.length;
            const value = choices[selectedIndex];
            previewImage.setTexture(this.selectionTextures[value]).setDisplaySize(36, 36);
            onChange(value);
        };

        previousButton.on('pointerdown', () => setSelection(-1));
        nextButton.on('pointerdown', () => setSelection(1));
        this.panel.add([labelText, previewImage, previousButton, nextButton, hotkeyText]);
        onChange(choices[selectedIndex]);

        return (step) => setSelection(step);
    }

    addWorkshopGift (color, shape)
    {
        if (this.bag.length >= this.bagCapacity)
        {
            this.workshopStatusText.setText(`Bag is full (${this.bagCapacity} / ${this.bagCapacity}).`);
            return;
        }

        this.bag.push({
            color,
            shape
        });
        this.workshopStatusText.setText(`Added ${color} ${shape.replaceAll('-', ' ')}.`);
        this.updateHud();
        this.refreshWorkshopBag();
    }

    getBagItemLabel (gift)
    {
        if (gift.type === 'morphing-gift')
        {
            return 'Morphing Gift';
        }
        if (gift.type === 'coal')
        {
            return 'Lump of Coal';
        }

        return `${gift.color} ${gift.shape.replaceAll('-', ' ')}`;
    }

    getGiftTextureKey (gift)
    {
        if (gift.type === 'morphing-gift' || gift.type === 'coal')
        {
            return gift.iconKey;
        }

        return `gift-${gift.color}-${gift.shape}`;
    }

    addRandomWorkshopGift ()
    {
        const color = this.workshopColors[Math.floor(Math.random() * this.workshopColors.length)];
        const shape = this.workshopShapes[Math.floor(Math.random() * this.workshopShapes.length)];
        this.addWorkshopGift(color, shape);
    }

    refreshWorkshopBag ()
    {
        for (const row of this.workshopBagRows)
        {
            row.destroy();
        }
        this.workshopBagRows = [];
        this.workshopBagTitle.setText(`Bag (${this.bag.length} / ${this.bagCapacity})`);

        if (this.bag.length === 0)
        {
            const emptyText = this.add.text(-336, 35, 'Bag is empty.', {
                fontFamily: 'Arial',
                fontSize: '17px',
                color: '#555555'
            });
            this.panel.add(emptyText);
            this.workshopBagRows.push(emptyText);
            return;
        }

        this.bag.forEach((gift, index) =>
        {
            const column = index % 3;
            const rowIndex = Math.floor(index / 3);
            const x = -220 + column * 210;
            const y = 42 + rowIndex * 58;
            const row = this.add.container(x, y).setExclusive(true);
            row.add(this.add.text(0, 0, `${index + 1}.`, {
                fontFamily: 'Arial',
                fontSize: '17px',
                color: '#183a2d'
            }));
            row.add(this.add.image(36, 18, this.getGiftTextureKey(gift))
                .setDisplaySize(38, 38));
            const removeButton = this.add.text(66, 0, '-', {
                fontFamily: 'Arial',
                fontSize: '17px',
                color: '#ffffff',
                backgroundColor: '#9b2226',
                padding: { x: 7, y: 2 }
            });
            removeButton.setInteractive({ useHandCursor: true });
            removeButton.on('pointerdown', () => this.removeWorkshopGift(index));
            row.add(removeButton);
            this.panel.add(row);
            this.workshopBagRows.push(row);
        });
    }

    removeWorkshopGift (giftIndex)
    {
        if (
            this.panelType !== 'workshop'
            || giftIndex < 0
            || giftIndex >= this.bag.length
        )
        {
            return;
        }

        const [gift] = this.bag.splice(giftIndex, 1);
        this.workshopStatusText.setText(`Removed ${this.getBagItemLabel(gift)}.`);
        this.updateHud();
        this.refreshWorkshopBag();
    }

    refreshHousePanel (house)
    {
        if (house.filled)
        {
            const matches = this.giftMatchesHouse(house.gift, house.houseData.spec);
            this.houseSlotText.setText(matches
                ? 'House slot: Filled (matches request)'
                : 'House slot: Filled (does not match)');
            this.houseSlotImage
                .setTexture(this.getGiftTextureKey(house.gift))
                .setDisplaySize(40, 40)
                .setVisible(true);
        }
        else
        {
            this.houseSlotText.setText('House slot: Empty');
            this.houseSlotImage.setVisible(false);
        }

        for (const row of this.panelGiftRows)
        {
            row.destroy();
        }
        this.panelGiftRows = [];

        if (this.bag.length === 0)
        {
            const emptyText = this.add.text(-260, -45, 'Bag is empty', {
                fontFamily: 'Arial',
                fontSize: '20px',
                color: '#555555'
            });
            this.panel.add(emptyText);
            this.panelGiftRows.push(emptyText);
            return;
        }

        this.bag.forEach((gift, index) =>
        {
            const isCoal = gift.type === 'coal';
            const column = index % 3;
            const rowIndex = Math.floor(index / 3);
            const x = -185 + column * 185;
            const y = -45 + rowIndex * 58;
            const rowBackground = this.add.rectangle(x, y, 170, 48, 0xe8f1df, 1)
                .setStrokeStyle(1, isCoal ? 0x777777 : 0x183a2d);
            const rowNumber = this.add.text(x - 70, y, `${index + 1}.`, {
                fontFamily: 'Arial',
                fontSize: '17px',
                color: isCoal ? '#777777' : '#183a2d'
            }).setOrigin(0.5);
            const rowImage = this.add.image(x - 34, y, this.getGiftTextureKey(gift))
                .setDisplaySize(36, 36)
                .setAlpha(isCoal ? 0.65 : 1);
            const rowItems = [rowBackground, rowNumber, rowImage];
            if (!isCoal)
            {
                rowBackground.setInteractive({ useHandCursor: true });
                rowBackground.on('pointerdown', () => this.deliverGift(index));
            }

            this.panel.add(rowItems);
            this.panelGiftRows.push(...rowItems);
        });
    }

    deliverGift (giftIndex)
    {
        if (!this.panel || giftIndex < 0 || giftIndex >= this.bag.length)
        {
            return;
        }

        const house = this.activeHouse;
        if (!house)
        {
            return;
        }

        if (this.bag[giftIndex].type === 'coal')
        {
            return;
        }

        const gift = this.bag.splice(giftIndex, 1)[0];
        const previousGift = house.gift;
        house.gift = gift;
        house.filled = true;
        house.setTexture('house-full').setDisplaySize(58, 50);

        if (previousGift)
        {
            this.bag.push(previousGift);
        }

        const matchText = this.giftMatchesHouse(gift, house.houseData.spec)
            ? 'The gift matches the request.'
            : 'The gift does not match the request.';
        this.panelStatus.setText(
            previousGift
                ? `Gift swapped; the old gift returned to your bag. ${matchText}`
                : `Gift placed in the house. ${matchText}`
        );
        this.updateHud();
        this.refreshHousePanel(house);
    }

    closePanel ()
    {
        if (this.panel)
        {
            const wasWorkshopPanel = this.panelType === 'workshop';
            this.panel.destroy(true);
            this.panel = null;
            this.panelType = null;
            this.activeHouse = null;
            this.houseSlotText = null;
            this.panelStatus = null;
            this.panelGiftRows = [];
            this.workshopAddButton = null;
            this.workshopRandomButton = null;
            this.workshopStatusText = null;
            this.workshopBagTitle = null;
            this.workshopBagRows = [];

            if (wasWorkshopPanel)
            {
                this.exitWorkshop();
            }
        }
    }

    exitWorkshop ()
    {
        this.isWorkshopAnimating = true;
        this.santa.body.setAcceleration(0, 0);
        this.santa.body.setVelocity(0, 0);
        this.santa.body.enable = false;

        this.tweens.add({
            targets: this.santa,
            x: this.workshop.entryX,
            y: this.workshop.entryY,
            scaleX: this.santaBaseScaleX,
            scaleY: this.santaBaseScaleY,
            duration: this.config.workshopAnimationDuration,
            ease: 'Sine.easeInOut',
            onComplete: () =>
            {
                this.santa.setScale(this.santaBaseScaleX, this.santaBaseScaleY);
                this.santa.body.updateFromGameObject();
                this.santa.body.setVelocity(0, 0);
                this.isInsideWorkshop = false;
                this.santa.body.enable = true;
                this.isWorkshopAnimating = false;
            }
        });
    }

    update (time, delta)
    {
        if (this.levelEnded || this.isTutorialOpen)
        {
            return;
        }

        this.updatePhaseSixTimers(delta);
        this.updateLevelTimer(delta);
        if (this.levelEnded)
        {
            return;
        }

        const left = this.cursors.left.isDown || this.wasd.left.isDown;
        const right = this.cursors.right.isDown || this.wasd.right.isDown;
        const up = this.cursors.up.isDown || this.wasd.up.isDown;
        const down = this.cursors.down.isDown || this.wasd.down.isDown;

        let accelerationX = 0;
        let accelerationY = 0;

        if (left)
        {
            accelerationX = -this.config.playerAcceleration;
        }
        else if (right)
        {
            accelerationX = this.config.playerAcceleration;
        }

        if (up)
        {
            accelerationY = -this.config.playerAcceleration;
        }
        else if (down)
        {
            accelerationY = this.config.playerAcceleration;
        }

        const speedMultiplier = this.reindeerBoostRemainingMs > 0 ? 1.5 : 1;
        this.santa.body.setMaxVelocity(
            this.config.playerSpeed * speedMultiplier,
            this.config.playerSpeed * speedMultiplier
        );
        accelerationX *= speedMultiplier;
        accelerationY *= speedMultiplier;
        if (this.eggnogRemainingMs > 0)
        {
            accelerationX *= -1;
            accelerationY *= -1;
        }

        if (accelerationX !== 0 && accelerationY !== 0)
        {
            accelerationX *= Math.SQRT1_2;
            accelerationY *= Math.SQRT1_2;
        }

        this.santa.body.setAcceleration(accelerationX, accelerationY);

        if (
            this.panel
            || this.isWorkshopAnimating
            || this.isInsideWorkshop
            || this.isRespawning
            || this.frostFreezeRemainingMs > 0
        )
        {
            accelerationX = 0;
            accelerationY = 0;
            this.santa.body.setAcceleration(0, 0);
            this.santa.body.setVelocity(0, 0);
        }

        this.updateSantaAnimation(accelerationX, accelerationY);
        this.syncSantaCollisionBody();
        this.updatePowerups(delta);
        this.nearbyHouse = this.isRespawning ? null : this.getHouseOverlappingSanta();

        if (
            !this.panel
            && !this.isWorkshopAnimating
            && !this.isInsideWorkshop
            && !this.isRespawning
            && this.isSantaOverlappingCircle(this.workshop.marker)
        )
        {
            this.interactionText.setText('Press E to fill your bag at the Workshop');
        }
        else if (this.nearbyHouse && !this.panel && !this.isRespawning)
        {
            this.interactionText.setText('Press E to interact with house');
        }
        else
        {
            this.interactionText.setText('');
        }

        this.updateGrinch(delta);
        this.updateTraps();
    }

    syncSantaCollisionBody ()
    {
        const scaleX = Math.abs(this.santa.scaleX);
        const scaleY = Math.abs(this.santa.scaleY);
        if (scaleX === 0 || scaleY === 0)
        {
            return;
        }

        this.santa.body.setSize(
            this.config.santaCollisionWidth / scaleX,
            this.config.santaCollisionHeight / scaleY,
            true
        );
    }

    getSantaCollisionRadius ()
    {
        return Math.hypot(this.santa.body.halfWidth, this.santa.body.halfHeight);
    }

    updateSantaAnimation (inputX, inputY)
    {
        const body = this.santa.body;
        const blockedX = (inputX < 0 && body.blocked.left)
            || (inputX > 0 && body.blocked.right);
        const blockedY = (inputY < 0 && body.blocked.up)
            || (inputY > 0 && body.blocked.down);
        const velocityX = blockedX ? 0 : body.velocity.x;
        const velocityY = blockedY ? 0 : body.velocity.y;

        if (blockedX)
        {
            body.setVelocityX(0);
        }
        if (blockedY)
        {
            body.setVelocityY(0);
        }

        if (Math.hypot(velocityX, velocityY) < 3)
        {
            this.santa.anims.stop();
            if (blockedX || blockedY)
            {
                if (inputX !== 0)
                {
                    this.santaDirection = inputX < 0 ? 'left' : 'right';
                }
                else if (inputY !== 0)
                {
                    this.santaDirection = inputY < 0 ? 'up' : 'down';
                }
                this.santa.setTexture(`santa-${this.santaDirection}-1`);
            }
            else if (inputX === 0 && inputY === 0)
            {
                this.santaDirection = 'down';
                this.santa.setTexture('santa-down-1');
            }
            return;
        }

        if (Math.abs(velocityX) > Math.abs(velocityY))
        {
            this.santaDirection = velocityX < 0 ? 'left' : 'right';
        }
        else
        {
            this.santaDirection = velocityY < 0 ? 'up' : 'down';
        }

        this.santa.anims.play(`santa-walk-${this.santaDirection}`, true);
    }
}
