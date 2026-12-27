use windows::Win32::{
    Foundation::HWND, System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER},
    UI::{Shell::*, WindowsAndMessaging::{CreateIcon, DestroyIcon,HICON}}
};

fn icon(index:usize)->HICON {
    let mut px=[0u32;32*32];
    for y in 0i32..32 {
        for x in 0i32..32 {
            let d=(2*y-31).abs();
            let u=if index==0 {31-x} else {x};
            let on=if index==1 {
                (4..28).contains(&y) && ((3..15).contains(&x)&&d<2*(16-x) || (18..22).contains(&x)||(24..28).contains(&x))
            } else {
                (4..22).contains(&u)&&d<((22-u)*4/3) || (23..27).contains(&u)&&d<24
            };
            if on {px[(y*32+x) as usize]=0xffeddbff;}
        }
    }
    unsafe { CreateIcon(None,32,32,1,32,[0u8;128].as_ptr(),px.as_ptr().cast()).unwrap_or_default() }
}
pub fn attach(raw:windows_sys::Win32::Foundation::HWND) {
    unsafe {
        let Ok(bar):windows::core::Result<ITaskbarList3>=CoCreateInstance(&TaskbarList,None,CLSCTX_INPROC_SERVER) else{return};
        if bar.HrInit().is_err(){return}
        let mut buttons=[THUMBBUTTON::default();3];
        for (i,label) in ["Предыдущий","Играть / пауза","Следующий"].iter().enumerate(){
            let mut tip=[0u16;260];
            for (p,c) in tip.iter_mut().zip(label.encode_utf16()){*p=c;}
            buttons[i]=THUMBBUTTON{dwMask:THB_ICON|THB_TOOLTIP, iId:810+i as u32,hIcon:icon(i),szTip:tip,..Default::default()};
        }
        let _=bar.ThumbBarAddButtons(HWND(raw),&buttons);
        for b in buttons{let _=DestroyIcon(b.hIcon);}
    }
}
