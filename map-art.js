export function drawMap(canvas, route = false) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = 1120;
    canvas.height = 850;
    ctx.fillStyle = '#e8e5db';
    ctx.fillRect(0, 0, 1120, 850);
    ctx.save();
    ctx.translate(500, 440);
    ctx.rotate(-.36);
    for(let col = -10; col < 12; col++){
        for(let row = -9; row < 10; row++){
            ctx.fillStyle = (col + row) % 3 === 0 ? '#dbd8cc' : '#e1ded3';
            ctx.fillRect(col * 69 + 7, row * 54 + 7, 54, 38);
        }
    }
    ctx.strokeStyle = '#f8f7f1';
    for(let col = -12; col < 13; col++){
        ctx.lineWidth = col % 4 === 0 ? 14 : 5;
        ctx.beginPath();
        ctx.moveTo(col * 69, -1000);
        ctx.lineTo(col * 69, 1000);
        ctx.stroke();
    }
    for(let row = -12; row < 13; row++){
        ctx.lineWidth = row % 3 === 0 ? 16 : 5;
        ctx.beginPath();
        ctx.moveTo(-1000, row * 54);
        ctx.lineTo(1000, row * 54);
        ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#c9dfbb';
    ctx.beginPath();
    ctx.moveTo(397, 323);
    ctx.lineTo(566, 346);
    ctx.lineTo(593, 468);
    ctx.lineTo(485, 517);
    ctx.lineTo(396, 467);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(296, 455);
    ctx.lineTo(371, 422);
    ctx.lineTo(412, 539);
    ctx.lineTo(327, 569);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#adcfda';
    ctx.beginPath();
    ctx.ellipse(349, 498, 15, 27, -.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c5e5ee';
    ctx.strokeStyle = '#adced6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1120, 0);
    ctx.lineTo(1120, 90);
    ctx.bezierCurveTo(845, 58, 754, 157, 527, 206);
    ctx.bezierCurveTo(308, 250, 191, 131, 0, 148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e5c892';
    ctx.lineWidth = 13;
    [
        [
            306,
            0,
            339,
            198
        ],
        [
            708,
            0,
            723,
            150
        ]
    ].forEach(([x, y, endX, endY])=>{
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
    });
    ctx.font = '600 15px Arial';
    ctx.fillStyle = '#606d6e';
    ctx.textAlign = 'center';
    const labels = [
        [
            'Charles River',
            174,
            113
        ],
        [
            'BACK BAY',
            171,
            393
        ],
        [
            'BEACON HILL',
            651,
            277
        ],
        [
            'Boston Common',
            485,
            430
        ],
        [
            'Public Garden',
            350,
            535
        ],
        [
            'DOWNTOWN',
            896,
            417
        ],
        [
            'FENWAY',
            180,
            653
        ],
        [
            'SOUTH END',
            556,
            748
        ],
        [
            'ROXBURY',
            360,
            817
        ]
    ];
    labels.forEach(([label, x, y])=>ctx.fillText(label, x, y));
    if (route) {
        ctx.strokeStyle = '#086887';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.setLineDash([
            15,
            9
        ]);
        ctx.beginPath();
        ctx.moveTo(302, 578);
        ctx.lineTo(417, 524);
        ctx.lineTo(560, 494);
        ctx.lineTo(628, 520);
        ctx.lineTo(915, 593);
        ctx.stroke();
    }
}
