class Mascot {
    static messagedico = {
        "aide": "Je suis là pour t'aider !",
        "bienvenue": "Bienvenue sur le site !",
        "merci": "De rien !",
        "au revoir": "Au revoir !",
        "erreur": "Une erreur est survenue.",
        "chargement": "Chargement en cours...",
        "" : ""
    }
    mute = false;
    reduit = false;

    message = "bienvenue";
    timeout = 3000;



    messageGet() {
        return this.message;
    }

    messageSet(message) {
        this.message = message;
        document.getElementById("mascot-message").textContent = message;
    }

    messageClose() {
        this.timeout = 0;
        this.messageSet("");
    }

    messageOpen(message, timeout = 3000) {
        this.messageSet(message);
        this.timeout = timeout;
    }

    muteMascot() {
        this.mute = !this.mute;
    }

    reduceMascot() {
        this.reduit = !this.reduit;
    }

    
    



}


window.addEventListener("museum:game:start", (event) => {
    event.countdownSeconds;
})

